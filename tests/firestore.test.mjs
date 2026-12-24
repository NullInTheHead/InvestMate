import { test, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  doc,
  getDoc,
  collection,
  getDocs,
  setDoc,
  deleteDoc,
  writeBatch,
  serverTimestamp,
  setLogLevel,
} from "firebase/firestore";
import {
  recordTrade,
  saveAlert,
  watchBook,
  saveName,
  saveFeedback,
  loadName,
} from "../src/domain/repository.mjs";
import { summarize } from "../src/domain/ledger.mjs";

let env, alice, bob, guest;
const buy = { symbol: "BTC", side: "buy", units: 100000000, price: 100000 };
const alert = { symbol: "BTC", direction: "above", target: 100000 };
const position = "users/alice/positions/BTC";

before(async () => {
  // Never run against a configured project, even when credentials are present.
  if (process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:8182")
    throw new Error("Start the local Firestore emulator first.");
  setLogLevel("silent");
  env = await initializeTestEnvironment({
    projectId: "demo-investmate",
    firestore: {
      host: "127.0.0.1",
      port: 8182,
      rules: readFileSync("firestore.rules", "utf8"),
    },
  });

  alice = env.authenticatedContext("alice").firestore();
  bob = env.authenticatedContext("bob").firestore();
  guest = env.unauthenticatedContext().firestore();
});
beforeEach(async () => env.clearFirestore());
after(async () => env?.cleanup());

test("profiles preserve legacy fields and have no public directory", async () => {
  await assertSucceeds(saveName(alice, "alice", "New Name"));
  assert.equal(await loadName(alice, "alice"), "New Name");
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), "users/alice"), {
      email: "demo@example.test",
      preferences: { emailAlerts: false },
      fullName: "Original",
    });
  });
  await assertSucceeds(saveName(alice, "alice", "Alice"));
  assert.equal(
    (await getDoc(doc(alice, "users/alice"))).data().email,
    "demo@example.test",
  );
  await assertFails(saveName(bob, "alice", "Changed"));
  await assertFails(saveName(alice, "alice", " "));
  await assertFails(
    setDoc(doc(alice, "users/alice"), { fullName: "Alice", admin: true }),
  );
  await assertFails(getDocs(collection(alice, "users")));
  for (const client of [guest, bob]) {
    await assertFails(getDoc(doc(client, "users/alice")));
    await assertFails(getDoc(doc(client, position)));
    await assertFails(getDocs(collection(client, "users/alice/trades")));
  }
});

test("feedback is self-attributed, bounded and write-only", async () => {
  const receipt = await assertSucceeds(
    saveFeedback(alice, "alice", "Test only"),
  );
  await assertFails(getDoc(receipt));
  await assertFails(saveFeedback(alice, "bob", "other user"));
  await assertFails(saveFeedback(alice, "alice", "x".repeat(1001)));
  await assertFails(saveFeedback(guest, "alice", "anon"));
});

test("alerts are keyed by asset and direction and private to their owner", async () => {
  await assertSucceeds(saveAlert(alice, "alice", alert));
  await assertSucceeds(saveAlert(alice, "alice", { ...alert, target: 23456 }));
  await assertFails(saveAlert(bob, "alice", alert));
  await assertFails(saveAlert(guest, "alice", alert, true));
  await assertFails(getDocs(collection(bob, "users/alice/alerts")));
  for (const extra of [
    { target: 0 },
    { target: 1.25 },
    { direction: "below" },
    { other: true },
    { target: 1e11 },
  ]) {
    await assertFails(
      setDoc(doc(alice, "users/alice/alerts/BTC-above"), {
        ...alert,
        ...extra,
      }),
    );
  }
  await assertSucceeds(saveAlert(alice, "alice", alert, true));
});

function direct(db, tradeFields = {}, positionFields = {}) {
  const batch = writeBatch(db);
  const ticket = doc(collection(db, "users/alice/trades"));
  batch.set(ticket, {
    ...buy,
    sequence: 1,
    createdAt: serverTimestamp(),
    ...tradeFields,
  });
  batch.set(doc(db, position), {
    lastTrade: ticket.id,
    units: buy.units,
    sequence: 1,
    ...positionFields,
  });
  return batch.commit();
}

test("rules reject standalone, forged and mismatched writes without the UI", async () => {
  await assertFails(
    setDoc(doc(collection(alice, "users/alice/trades")), {
      ...buy,
      sequence: 1,
      createdAt: serverTimestamp(),
    }),
  );
  await assertFails(
    setDoc(doc(alice, position), {
      units: 1,
      sequence: 1,
      lastTrade: "A".repeat(20),
    }),
  );
  await assertFails(direct(guest));
  await assertFails(direct(bob));
  for (const fields of [
    { units: 0 },
    { price: -1 },
    { price: 1.01 },
    { price: 1e11 },
    { side: "mint" },
    { sequence: 2 },
    { symbol: "ETH" },
    { extra: "test" },
    { createdAt: new Date(0) },
  ]) {
    await assertFails(direct(alice, fields));
  }
  await assertFails(direct(alice, { units: 1 }, { units: 1 }));
  await assertFails(direct(alice, { side: "sell" }, { units: -buy.units }));
  await assertFails(direct(alice, {}, { units: 2 * buy.units }));
  await assertFails(direct(alice, { sequence: 2 }, { sequence: 2 }));
  assert.equal((await getDoc(doc(alice, position))).exists(), false);
});

test("atomic trade and concurrent sells conserve a nonnegative, immutable balance", async () => {
  await assertSucceeds(recordTrade(alice, "alice", buy));
  const first = (await getDoc(doc(alice, position))).data();
  const past = doc(alice, "users/alice/trades", first.lastTrade);
  await assertFails(deleteDoc(past));
  await assertFails(setDoc(past, { price: 1 }, { merge: true }));
  await assertFails(
    setDoc(doc(alice, position), {
      ...first,
      units: 2 * buy.units,
      sequence: 2,
    }),
  );
  await assertFails(
    direct(
      alice,
      { sequence: 2, side: "sell", units: 2 * buy.units },
      { sequence: 2, units: -buy.units },
    ),
  );
  const sell = { ...buy, side: "sell", units: 60000000 };
  const outcomes = await Promise.allSettled([
    recordTrade(alice, "alice", sell),
    recordTrade(alice, "alice", sell),
  ]);
  assert.equal(
    outcomes.filter((result) => result.status === "fulfilled").length,
    1,
  );
  // The emulator can evaluate rules against a newer position before the
  // transaction retries. Both paths must leave exactly one successful sale.
  const rejection = outcomes.find(
    (result) => result.status === "rejected",
  ).reason;
  if (rejection.code !== "permission-denied")
    assert.match(rejection.message, /sell/);
  await assert.rejects(recordTrade(alice, "alice", sell), /sell/);
  assert.equal(
    (await getDocs(collection(alice, "users/alice/trades"))).size,
    2,
  );
  assert.equal((await getDoc(doc(alice, position))).data().units, 40000000);
});

test("reader loads confirmed transactions and alerts together", async () => {
  await recordTrade(alice, "alice", buy);
  await recordTrade(alice, "alice", { ...buy, side: "sell", units: 60000000 });
  await saveAlert(alice, "alice", alert);
  const book = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      stop();
      reject(new Error("No confirmed snapshot"));
    }, 5000);
    const stop = watchBook(
      alice,
      "alice",
      (data) => {
        clearTimeout(timeout);
        stop();
        resolve(data);
      },
      reject,
    );
  });
  assert.equal(book.trades.length, 2);
  assert.equal(summarize(book.trades).positions.BTC.units, 40000000);
  assert.deepEqual(book.alerts, [alert]);
});

test("legacy profile names can be repaired without touching existing fields", async () => {
  const legacy = {
    email: "legacy@example.test",
    phone: "",
    preferences: { smsAlerts: false, priceAlerts: true },
    fullName: { given: "Old" },
    displayName: "  Old Tester  ",
  };
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), "users/alice"), legacy);
  });
  assert.equal(await loadName(alice, "alice"), "Old Tester");
  await assertSucceeds(saveName(alice, "alice", "Repaired"));
  assert.deepEqual((await getDoc(doc(alice, "users/alice"))).data(), {
    ...legacy,
    fullName: "Repaired",
  });
  await assertFails(
    setDoc(
      doc(alice, "users/alice"),
      { fullName: "Renamed", phone: "changed" },
      { merge: true },
    ),
  );
  await assertFails(saveName(alice, "alice", "x".repeat(81)));
});

test("malformed legacy values do not become form content or disclose another field", async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), "users/alice"), {
      email: "legacy@example.test",
      fullName: 42,
      phone: "unknown",
    });
  });
  assert.equal(await loadName(alice, "alice"), "");
  assert.equal(await loadName(bob, "bob"), "");
});

test("an invalid listener cannot return a previously valid book after an alert write", async () => {
  await recordTrade(alice, "alice", buy);
  const updates = [];
  const errors = [];
  const stop = watchBook(
    alice,
    "alice",
    (book) => updates.push(book),
    (error) => errors.push(error),
  );
  async function waitFor(predicate) {
    for (let i = 0; i < 120 && !predicate(); i++)
      await new Promise((resolve) => setTimeout(resolve, 25));
    assert.ok(predicate());
  }
  try {
    await waitFor(() => updates.length > 0);
    const firstCount = updates.length;
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "users/alice/trades/bad"), {
        side: "invalid",
      });
    });
    await waitFor(() => errors.length > 0);
    await saveAlert(alice, "alice", alert);
    await env.withSecurityRulesDisabled(async (ctx) => {
      await deleteDoc(doc(ctx.firestore(), "users/alice/trades/bad"));
    });
    await waitFor(
      () => updates.length > firstCount && updates.at(-1).alerts.length === 1,
    );
    assert.equal(updates.length, firstCount + 1);
  } finally {
    stop();
  }
});
