const test = require("node:test");
const assert = require("node:assert/strict");
const {
  parseUnits,
  parsePrice,
  decimal,
  summarize,
  valueCents,
  nextPosition,
  LedgerError,
  alertKey,
  alertReached,
  MAX_UNITS,
  MAX_PRICE,
  MAX_TRADES,
} = require("../src/domain/ledger.mjs");

function trade(sequence, side, amount, price, symbol = "BTC") {
  return {
    sequence,
    symbol,
    side,
    units: parseUnits(amount),
    price: parsePrice(price),
  };
}

test("decimal input maps to integer units without parseFloat coercions", () => {
  for (const input of [
    "",
    " ",
    "-1",
    "1e2",
    "2.3.4",
    "1,5",
    "Infinity",
    "+2",
    "0",
    "0.000000009",
    "10000.00000001",
    false,
    null,
    12,
  ]) {
    assert.throws(() => parseUnits(input), LedgerError);
  }
  assert.equal(parseUnits("0.00000001"), 1);
  assert.equal(parseUnits("10000"), MAX_UNITS);
  assert.equal(parsePrice("1000000.00"), MAX_PRICE);
  assert.equal(decimal(parseUnits("1.12000000"), 8), "1.12");
  assert.equal(decimal(1, 4), "0.0001");
  assert.throws(() => parsePrice("1.23456"), LedgerError);
  assert.throws(() => parsePrice("1000000.0001"), LedgerError);
});

test("cent rounding, minimum trade and large products", () => {
  assert.equal(valueCents(parseUnits("1"), parsePrice("0.025")), 3);
  assert.equal(valueCents(MAX_UNITS - 1, MAX_PRICE - 1), 999999999899);
  assert.throws(
    () => nextPosition(null, trade(1, "buy", "0.000001", "2")),
    /at least/,
  );
  assert.doesNotThrow(() =>
    nextPosition(null, trade(1, "buy", "0.00000001", "1000000")),
  );
});

test("weighted average, partial sale and closing sale conserve each cent", () => {
  const rows = [
    trade(1, "buy", "2", "10"),
    trade(2, "buy", "1", "20"),
    trade(3, "sell", "1", "16"),
  ];
  const first = summarize([...rows].reverse(), { BTC: parsePrice("15") });
  assert.equal(first.realized, 267);
  assert.equal(first.unrealized, 333);
  assert.equal(first.cost, 2667);
  assert.equal(first.netSpent, 2400);
  const last = summarize([...rows, trade(4, "sell", "2", "12")], {});
  assert.equal(last.cost, 0);
  assert.equal(last.realized, 0);
  assert.deepEqual(last.holdings, []);
  assert.equal(last.positions.BTC.sequence, 4);
});

test("asset order is independent and unavailable prices stay unknown", () => {
  const rows = [trade(1, "buy", "1", "12", "SOL"), trade(1, "buy", "1", "3")];
  assert.equal(summarize(rows).unrealized, null);
  assert.throws(() => summarize(rows, { SOL: parsePrice("13") }), /quote/);
  const account = summarize(rows, {
    BTC: parsePrice("20"),
    SOL: parsePrice("13"),
  });
  assert.equal(account.value, 3300);
  assert.equal(account.holdings[0].symbol, "BTC");
  assert.equal(account.unrealized, 1800);
});

test("malformed, reordered, missing, duplicate, oversized and short trades", () => {
  const row = trade(1, "buy", "2", "10");
  assert.throws(() => summarize([row, row]), /duplicate/);
  assert.throws(() => summarize([{ ...row, sequence: 2 }]), /Missing/);
  assert.throws(
    () => summarize([row, trade(2, "sell", "2.00000001", "10")]),
    /sell/,
  );
  for (const extra of [
    { units: 0 },
    { units: 0.1 },
    { price: MAX_PRICE + 1 },
    { side: "hold" },
    { symbol: "toString" },
  ]) {
    assert.throws(() => summarize([{ ...row, ...extra }]), LedgerError);
  }
  assert.throws(
    () => nextPosition({ units: MAX_UNITS, sequence: 1 }, row),
    /10,000/,
  );
  assert.throws(
    () => nextPosition({ units: 0, sequence: MAX_TRADES }, row),
    /limit/,
  );
});

test("simulated book reconciles under varying prices after every trade", () => {
  const rows = [];
  for (let seq = 1; seq <= MAX_TRADES; seq++) {
    rows.push(
      trade(
        seq,
        seq % 2 === 0 ? "sell" : "buy",
        seq % 2 === 0 ? "0.002" : "0.003",
        String(61 + seq * 17),
      ),
    );
    const book = summarize(rows, { BTC: parsePrice("128") });
    assert.equal(book.value - book.netSpent, book.realized + book.unrealized);
  }
});

test("alerts include equality and are unknown when a price is unavailable", () => {
  for (const direction of ["above", "below"]) {
    const alert = { symbol: "ETH", direction, target: 1000 };
    assert.equal(alertKey(alert), "ETH-" + direction);
    assert.equal(alertReached(alert, { ETH: 1000 }), true);
    assert.equal(alertReached(alert, { ETH: 999 }), direction === "below");
    assert.equal(alertReached(alert, null), null);
  }
  assert.throws(
    () => alertKey({ symbol: "ETH", direction: "maybe", target: 100 }),
    LedgerError,
  );
});

const { readDemo, appendDemo, changeAlert } = require("../src/domain/demo.mjs");
test("demo survives JSON round-trips and does not mutate a fresh sample", () => {
  const demo = readDemo(null);
  const copy = appendDemo(
    demo,
    trade(99, "sell", "0.1", "58420.5"),
    "new",
    Date.now(),
  );
  assert.equal(copy.trades.at(-1).sequence, 3);
  const restored = readDemo(JSON.stringify(copy));
  assert.equal(summarize(restored.trades).holdings.length, 3);
  assert.equal(summarize(demo.trades).holdings.length, 4);
  assert.equal(summarize(demo.trades).realized, 9300);
  assert.throws(() => readDemo("{"));
  assert.throws(
    () =>
      readDemo(
        JSON.stringify({ ...demo, trades: [...demo.trades, demo.trades[0]] }),
      ),
    LedgerError,
  );
});

test("updating an alert replaces only the matching direction and asset", () => {
  const demo = readDemo(null);
  const rule = { ...demo.alerts[0], target: 100 };
  const changed = changeAlert(demo, rule);
  assert.equal(changed.alerts.length, 2);
  assert.equal(changed.alerts.at(-1).target, 100);
  assert.deepEqual(changeAlert(changed, rule, true).alerts, [demo.alerts[1]]);
});

const { selectBackend } = require("../src/domain/backend.mjs");
test("web config alone never enables a cloud connection", () => {
  const web = {
    REACT_APP_FIREBASE_PROJECT_ID: "demo-test",
    REACT_APP_FIREBASE_AUTH_DOMAIN: "example.test",
    REACT_APP_FIREBASE_API_KEY: "placeholder",
    REACT_APP_FIREBASE_APP_ID: "demo-app",
  };
  const reviewed = { ...web, REACT_APP_FIRESTORE_RULES_PROJECT: "demo-test" };
  assert.equal(
    selectBackend({ ...reviewed, REACT_APP_DEMO_ONLY: "TRUE" }, "example.test")
      .enabled,
    false,
  );
  const emulator = { ...reviewed, REACT_APP_USE_EMULATORS: "true" };
  assert.equal(selectBackend(web, "example.test").enabled, false);
  assert.equal(
    selectBackend(
      { ...reviewed, REACT_APP_FIREBASE_PROJECT_ID: "another-test" },
      "example.test",
    ).enabled,
    false,
  );
  assert.equal(selectBackend(reviewed, "example.test").enabled, true);
  assert.equal(
    selectBackend({ ...reviewed, REACT_APP_DEMO_ONLY: "true" }, "example.test")
      .enabled,
    false,
  );
  assert.equal(selectBackend(emulator, "example.test").enabled, false);
  assert.equal(
    selectBackend(emulator, "127.0.0.1").settings.projectId,
    "demo-investmate",
  );
  assert.equal(
    selectBackend({ ...emulator, REACT_APP_DEMO_ONLY: "true" }, "localhost")
      .settings,
    null,
  );
});

test("a guest tour suppresses even authorized cloud and emulator projects", () => {
  const web = {
    REACT_APP_FIREBASE_PROJECT_ID: "demo-check",
    REACT_APP_FIREBASE_AUTH_DOMAIN: "example.test",
    REACT_APP_FIREBASE_API_KEY: "placeholder",
    REACT_APP_FIREBASE_APP_ID: "demo-only",
    REACT_APP_FIRESTORE_RULES_PROJECT: "demo-check",
  };
  assert.equal(selectBackend(web, "example.test", true).settings, null);
  assert.equal(
    selectBackend(
      { ...web, REACT_APP_USE_EMULATORS: "true" },
      "127.0.0.1",
      true,
    ).settings,
    null,
  );
  assert.equal(
    selectBackend({ ...web, REACT_APP_USE_EMULATORS: "TRUE" }, "localhost")
      .enabled,
    false,
  );
  assert.equal(
    selectBackend({ ...web, REACT_APP_FIREBASE_APP_ID: "   " }, "example.test")
      .enabled,
    false,
  );
});
