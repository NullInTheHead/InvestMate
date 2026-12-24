const {
  parsePrice,
  parseUnits,
  nextPosition,
  summarize,
  alertKey,
  LedgerError,
} = require("./ledger");

const STORAGE_KEY = "investmate.demo.v1";

// Fictional entries, separate from every signed-in account.
function starterBook() {
  const trades = [
    ["2026-01-03", "BTC", "buy", "0.12", "47850"],
    ["2026-01-12", "ETH", "buy", "1.4", "2300"],
    ["2026-02-08", "LINK", "buy", "110", "13.5"],
    ["2026-02-11", "BTC", "sell", "0.02", "52500"],
    ["2026-02-17", "SOL", "buy", "17", "145"],
  ].map(([date, symbol, side, qty, usd], index) => ({
    id: "sample-" + index,
    createdAt: Date.parse(date + "T15:30:00Z"),
    symbol,
    side,
    units: parseUnits(qty),
    price: parsePrice(usd),
    sequence: index === 3 ? 2 : 1,
  }));
  return {
    trades,
    alerts: [
      { symbol: "SOL", direction: "below", target: parsePrice("135") },
      { symbol: "BTC", direction: "above", target: parsePrice("62000") },
    ],
  };
}

function readDemo(raw) {
  if (raw === null) return starterBook();
  const book = JSON.parse(raw);
  if (!Array.isArray(book.trades) || !Array.isArray(book.alerts))
    throw new LedgerError("Invalid demo.");
  const ids = new Set();
  for (const row of book.trades) {
    if (
      typeof row.id !== "string" ||
      ids.has(row.id) ||
      !Number.isSafeInteger(row.createdAt) ||
      !Number.isFinite(new Date(row.createdAt).getTime())
    )
      throw new LedgerError("Invalid transaction.");
    ids.add(row.id);
  }
  summarize(book.trades);
  if (new Set(book.alerts.map(alertKey)).size !== book.alerts.length)
    throw new LedgerError("Duplicate alerts.");
  return book;
}

function appendDemo(book, trade, id, createdAt) {
  const position = summarize(book.trades).positions[trade.symbol];
  const { sequence } = nextPosition(position, trade);
  return {
    ...book,
    trades: [...book.trades, { ...trade, id, createdAt, sequence }],
  };
}

function changeAlert(book, alert, remove = false) {
  const key = alertKey(alert);
  const alerts = book.alerts.filter((row) => alertKey(row) !== key);
  return { ...book, alerts: remove ? alerts : [...alerts, alert] };
}

module.exports = {
  STORAGE_KEY,
  starterBook,
  readDemo,
  appendDemo,
  changeAlert,
};
