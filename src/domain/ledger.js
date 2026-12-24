// Whole units throughout the ledger. A price tick is USD 0.0001.
const ASSETS = Object.freeze({
  BTC: { name: "Bitcoin", id: "bitcoin", color: "#ed942b" },
  ETH: { name: "Ethereum", id: "ethereum", color: "#6276db" },
  SOL: { name: "Solana", id: "solana", color: "#148978" },
  XRP: { name: "XRP", id: "ripple", color: "#374559" },
  LINK: { name: "Chainlink", id: "chainlink", color: "#2864d7" },
  ADA: { name: "Cardano", id: "cardano", color: "#ba596e" },
  AVAX: { name: "Avalanche", id: "avalanche-2", color: "#dc584b" },
  LTC: { name: "Litecoin", id: "litecoin", color: "#9670bb" },
});
const SYMBOLS = Object.keys(ASSETS);
const MAX_UNITS = 1_000_000_000_000; // 10,000 tokens per asset
const MAX_PRICE = 10_000_000_000; // USD 1 million
const MAX_TRADES = 250; // per asset

class LedgerError extends Error {}

function check(condition, message) {
  if (!condition) throw new LedgerError(message);
}

function parseDecimal(input, places, max, field) {
  const text = typeof input === "string" ? input.trim() : "";
  const match = /^(\d+)(?:\.(\d+))?$/.exec(text);
  check(
    match && (match[2] || "").length <= places && text.length <= 24,
    field + " must use digits and up to " + places + " decimal places.",
  );
  const value = Number(match[1] + (match[2] || "").padEnd(places, "0"));
  check(
    Number.isSafeInteger(value) && value > 0 && value <= max,
    field + " must be above zero and at most " + max / 10 ** places + ".",
  );
  return value;
}
const parseUnits = (text) => parseDecimal(text, 8, MAX_UNITS, "Quantity");
const parsePrice = (text) => parseDecimal(text, 4, MAX_PRICE, "Price");

function decimal(value, places) {
  const digits = String(value).padStart(places + 1, "0");
  const tail = digits.slice(-places).replace(/0+$/, "");
  return digits.slice(0, -places) + (tail ? "." + tail : "");
}

function validPrice(value) {
  return Number.isSafeInteger(value) && value > 0 && value <= MAX_PRICE;
}

// Round positive amounts to the nearest cent, with ties going up. Intermediate
// products exceed Number.MAX_SAFE_INTEGER long before the cent total does.
function prorate(amount, part, total) {
  const divisor = BigInt(total);
  return Number(
    (BigInt(amount) * BigInt(part) + divisor / BigInt(2)) / divisor,
  );
}

function valueCents(units, price) {
  return prorate(units, price, 10_000_000_000);
}

function validateTrade({ symbol, side, units, price }) {
  check(SYMBOLS.includes(symbol), "Choose a supported asset.");
  check(side === "buy" || side === "sell", "Choose buy or sell.");
  check(
    Number.isSafeInteger(units) && units >= 1 && units <= MAX_UNITS,
    "Invalid quantity.",
  );
  check(validPrice(price), "Invalid unit price.");
  check(
    BigInt(units) * BigInt(price) >= BigInt(10_000_000_000),
    "Each trade must be worth at least $0.01 before rounding.",
  );
}

function nextPosition(previous, trade) {
  validateTrade(trade);
  const prior = previous || { units: 0, sequence: 0 };
  check(
    Number.isSafeInteger(prior.units) &&
      prior.units >= 0 &&
      prior.units <= MAX_UNITS &&
      Number.isInteger(prior.sequence) &&
      prior.sequence >= 0,
    "Invalid stored position.",
  );
  check(
    prior.sequence < MAX_TRADES,
    "This asset has reached its 250-trade limit.",
  );
  const units =
    prior.units + (trade.side === "buy" ? trade.units : -trade.units);
  check(units >= 0, "You cannot sell more than you hold.");
  check(units <= MAX_UNITS, "Hold up to 10,000 units of one asset.");
  return { units, sequence: prior.sequence + 1 };
}

// Trades have a consecutive sequence within each asset. The wall clock is only
// for display. A sell removes its pro-rata share of the remaining book cost.
function summarize(trades, prices = null) {
  const positions = {};
  let realized = 0,
    netSpent = 0;
  for (const trade of [...trades].sort((a, b) => a.sequence - b.sequence)) {
    const { symbol, side, units, price, sequence } = trade;
    const old = positions[symbol];
    const next = nextPosition(old, trade);
    check(
      sequence === next.sequence,
      "Missing or duplicate transaction in history.",
    );
    const total = valueCents(units, price);
    let cost = old?.cost || 0;
    if (side === "buy") {
      cost += total;
      netSpent += total;
    } else {
      const released = prorate(cost, units, old.units);
      cost -= released;
      realized += total - released;
      netSpent -= total;
    }
    positions[symbol] = { ...next, symbol, cost };
  }
  const holdings = Object.values(positions).filter((row) => row.units > 0);
  let cost = 0,
    value = 0;
  for (const row of holdings) {
    cost += row.cost;
    if (prices) {
      check(validPrice(prices[row.symbol]), "Missing or invalid quote.");
      row.value = valueCents(row.units, prices[row.symbol]);
      row.unrealized = row.value - row.cost;
      value += row.value;
    }
  }
  holdings.sort((a, b) => (prices ? b.value - a.value : b.cost - a.cost));
  return {
    positions,
    holdings,
    cost,
    realized,
    netSpent,
    value: prices ? value : null,
    unrealized: prices ? value - cost : null,
  };
}

function alertKey({ symbol, direction, target }) {
  check(
    SYMBOLS.includes(symbol) &&
      ["above", "below"].includes(direction) &&
      validPrice(target),
    "Choose a supported asset and a valid threshold.",
  );
  return symbol + "-" + direction;
}

function alertReached(alert, prices) {
  alertKey(alert);
  const quote = prices?.[alert.symbol];
  if (!validPrice(quote)) return null;
  return alert.direction === "above"
    ? quote >= alert.target
    : quote <= alert.target;
}

module.exports = {
  ASSETS,
  SYMBOLS,
  MAX_PRICE,
  MAX_UNITS,
  MAX_TRADES,
  LedgerError,
  parseUnits,
  parsePrice,
  decimal,
  validPrice,
  nextPosition,
  summarize,
  valueCents,
  alertKey,
  alertReached,
};
