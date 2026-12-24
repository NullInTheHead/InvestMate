import {
  collection,
  doc,
  runTransaction,
  serverTimestamp,
  onSnapshot,
  getDoc,
  query,
  limit,
} from "firebase/firestore";
import {
  nextPosition,
  alertKey,
  summarize,
  SYMBOLS,
  MAX_TRADES,
} from "./ledger.mjs";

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

// A normal offline Firestore write may sit pending until the device reconnects.
// These forms need server confirmation. Use an online commit with one attempt,
// without an extra read or a retry that might duplicate feedback.
function commitEntry(db, ref, data, options) {
  return runTransaction(
    db,
    async (transaction) => {
      if (data === null) transaction.delete(ref);
      else if (options) transaction.set(ref, data, options);
      else transaction.set(ref, data);
      return ref;
    },
    { maxAttempts: 1 },
  );
}

function saveAlert(db, uid, alert, remove = false) {
  const ref = doc(db, "users", uid, "alerts", alertKey(alert));
  return commitEntry(db, ref, remove ? null : alert);
}

function watchBook(db, uid, onBook, onError) {
  const book = {};
  function listen(name, maximum, convert) {
    function invalidate(error) {
      delete book[name];
      onError(error);
    }
    const target = query(
      collection(db, "users", uid, name),
      limit(maximum + 1),
    );
    return onSnapshot(
      target,
      { includeMetadataChanges: true },
      (snapshot) => {
        if (snapshot.metadata.hasPendingWrites) return;
        // Never mix a cache-only or rejected listener with fresh results.
        if (snapshot.metadata.fromCache) {
          if (book[name])
            invalidate(new Error("Account connection interrupted."));
          return;
        }
        try {
          if (snapshot.size > maximum)
            throw new Error("Unexpected ledger size.");
          book[name] = snapshot.docs.map(convert);
          if (book.trades && book.alerts) {
            summarize(book.trades);
            onBook({ ...book });
          }
        } catch (error) {
          invalidate(error);
        }
      },
      invalidate,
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
  const data = snapshot.data();
  // Early profiles may lack fullName or carry a non-text value. Never
  // coerce objects or email/phone fields into a public display name.
  for (const candidate of [data?.fullName, data?.displayName, data?.name]) {
    if (typeof candidate === "string" && candidate.trim())
      return candidate.trim();
  }
  return "";
}
function saveName(db, uid, fullName) {
  return commitEntry(
    db,
    doc(db, "users", uid),
    { fullName: fullName.trim() },
    { merge: true },
  );
}
function saveFeedback(db, uid, message) {
  return commitEntry(db, doc(collection(db, "feedback")), {
    uid,
    message: message.trim(),
    timestamp: serverTimestamp(),
  });
}
export { recordTrade, saveAlert, watchBook, loadName, saveName, saveFeedback };
