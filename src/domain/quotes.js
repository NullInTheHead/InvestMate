const { ASSETS, SYMBOLS, parsePrice, validPrice } = require("./ledger");

const QUOTE_LIFETIME_MS = 15 * 60 * 1000;
const SAMPLE_QUOTES = {
  sample: true,
  prices: {
    BTC: parsePrice("58420.50"),
    ETH: parsePrice("2746.5"),
    SOL: parsePrice("132.8"),
    XRP: parsePrice("1.24"),
    LINK: parsePrice("14.2"),
    ADA: parsePrice("0.6254"),
    AVAX: parsePrice("21.38"),
    LTC: parsePrice("72.61"),
  },
  changes: {
    BTC: 2.41,
    ETH: -1.06,
    SOL: -3.3,
    XRP: 0.91,
    LINK: 1.2,
    ADA: -1.42,
    AVAX: 0.61,
    LTC: 1.72,
  },
};
function fresh(asOf, now = Date.now()) {
  return (
    Number.isSafeInteger(asOf) &&
    now - asOf <= QUOTE_LIFETIME_MS &&
    now - asOf >= -60_000
  );
}

function validChange(value) {
  return (
    value === null ||
    (Number.isFinite(value) && value >= -100 && value < 100000)
  );
}

function checkQuotes(snapshot, now = Date.now()) {
  if (
    !snapshot ||
    !fresh(snapshot.asOf, now) ||
    !SYMBOLS.every(
      (symbol) =>
        validPrice(snapshot.prices?.[symbol]) &&
        validChange(snapshot.changes?.[symbol]),
    )
  ) {
    throw new Error("Unavailable quotes.");
  }
  return {
    prices: snapshot.prices,
    changes: snapshot.changes,
    asOf: snapshot.asOf,
  };
}

function normalizeQuotes(body, now = Date.now()) {
  const prices = {},
    changes = {};
  let asOf = Infinity;
  for (const symbol of SYMBOLS) {
    const quote = body?.[ASSETS[symbol].id];
    if (
      !Number.isFinite(quote?.usd) ||
      !Number.isInteger(quote.last_updated_at) ||
      !fresh(quote.last_updated_at * 1000, now)
    ) {
      throw new Error("Incomplete quote.");
    }
    prices[symbol] = Math.round(quote.usd * 10000);
    changes[symbol] = quote.usd_24h_change ?? null;
    asOf = Math.min(asOf, quote.last_updated_at * 1000);
  }
  return checkQuotes({ prices, changes, asOf }, now);
}

function normalizeMarket(body, now = Date.now()) {
  if (!Array.isArray(body) || body.length > 10 || body.length === 0)
    throw new Error("Missing markets.");
  return body.map((row) => {
    const {
      id,
      symbol,
      name,
      current_price: price,
      price_change_percentage_24h: change,
      last_updated,
    } = row;
    const asOf = Date.parse(last_updated);
    if (
      typeof id !== "string" ||
      !/^[a-zA-Z0-9-]{1,100}$/.test(id) ||
      typeof symbol !== "string" ||
      !symbol ||
      symbol.length > 24 ||
      typeof name !== "string" ||
      !name ||
      name.length > 96 ||
      !fresh(asOf, now) ||
      !Number.isFinite(price) ||
      price <= 0 ||
      !validChange(change)
    ) {
      throw new Error("Invalid market row.");
    }
    return { id, symbol: symbol.toUpperCase(), name, price, change, asOf };
  });
}
module.exports = {
  QUOTE_LIFETIME_MS,
  SAMPLE_QUOTES,
  fresh,
  checkQuotes,
  normalizeQuotes,
  normalizeMarket,
};
