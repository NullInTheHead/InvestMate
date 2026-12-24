const {
  collection,
  doc,
  runTransaction,
  serverTimestamp,
  onSnapshot,
  setDoc,
  deleteDoc,
  addDoc,
  getDoc,
  query,
  limit,
} = require("firebase/firestore");
const {
  nextPosition,
  alertKey,
  summarize,
  SYMBOLS,
  MAX_TRADES,
} = require("./ledger");

function recordTrade(db, uid, trade) {
  const entry = doc(collection(db, "users", uid, "trades"));
  const position = doc(db, "users", uid, "positions", trade.symbol);

  // Firestore retries if a concurrent tab changes this asset. Allocate the
  // document ID outside the callback and re-check holdings on every retry.
  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(position);
    const next = nextPosition(snapshot.data(), trade);
    transaction.set(entry, {
      ...trade,
      sequence: next.sequence,
      createdAt: serverTimestamp(),
    });
    transaction.set(position, { ...next, lastTrade: entry.id });
  });
}

function saveAlert(db, uid, alert, remove = false) {
  const ref = doc(db, "users", uid, "alerts", alertKey(alert));
  return remove ? deleteDoc(ref) : setDoc(ref, alert);
}

function watchBook(db, uid, onBook, onError) {
  const book = {};
  function listen(name, maximum, convert) {
    const target = query(
      collection(db, "users", uid, name),
      limit(maximum + 1),
    );
    return onSnapshot(
      target,
      { includeMetadataChanges: true },
      (snapshot) => {
        if (snapshot.metadata.hasPendingWrites) return;
        // No first render from a possibly incomplete cache or another session.
        if (snapshot.metadata.fromCache && !book[name]) return;
        try {
          if (snapshot.size > maximum)
            throw new Error("Unexpected ledger size.");
          book[name] = snapshot.docs.map(convert);
          if (book.trades && book.alerts) {
            summarize(book.trades);
            onBook({ ...book });
          }
        } catch (error) {
          onError(error);
        }
      },
      onError,
    );
  }
  const removeTrades = listen(
    "trades",
    SYMBOLS.length * MAX_TRADES,
    (snapshot) => {
      const data = snapshot.data();
      return { ...data, id: snapshot.id, createdAt: data.createdAt.toMillis() };
    },
  );
  const removeAlerts = listen("alerts", SYMBOLS.length * 2, (snapshot) => {
    const data = snapshot.data();
    if (alertKey(data) !== snapshot.id) throw new Error("Invalid alert.");
    return data;
  });
  return () => {
    removeTrades();
    removeAlerts();
  };
}

async function loadName(db, uid) {
  const snapshot = await getDoc(doc(db, "users", uid));
  return snapshot.data()?.fullName || "";
}
function saveName(db, uid, fullName) {
  return setDoc(
    doc(db, "users", uid),
    { fullName: fullName.trim() },
    { merge: true },
  );
}
function saveFeedback(db, uid, message) {
  return addDoc(collection(db, "feedback"), {
    uid,
    message: message.trim(),
    timestamp: serverTimestamp(),
  });
}
module.exports = {
  recordTrade,
  saveAlert,
  watchBook,
  loadName,
  saveName,
  saveFeedback,
};
