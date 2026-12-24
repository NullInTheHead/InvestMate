const test = require("node:test");
const assert = require("node:assert/strict");
const { ASSETS, summarize, alertReached } = require("../src/domain/ledger.mjs");
const { starterBook } = require("../src/domain/demo.mjs");
const {
  normalizeQuotes,
  normalizeMarket,
  checkQuotes,
  SAMPLE_QUOTES,
  QUOTE_LIFETIME_MS,
} = require("../src/domain/quotes.mjs");

const now = Date.parse("2026-01-01T00:00:00Z");
function quotes(stamp = now) {
  return Object.fromEntries(
    Object.values(ASSETS).map(({ id }, n) => [
      id,
      {
        usd: 10.01234,
        usd_24h_change: n === 0 ? null : -2.5,
        last_updated_at: stamp / 1000 - n,
      },
    ]),
  );
}
function markets() {
  return [
    {
      id: "bitcoin",
      name: "Bitcoin",
      symbol: "btc",
      current_price: 50000,
      price_change_percentage_24h: 2.5,
      last_updated: new Date().toISOString(),
    },
  ];
}

test("sample market matches the demonstration's ledger and two distinct alert states", () => {
  const demo = starterBook(),
    prices = SAMPLE_QUOTES.prices;
  const book = summarize(demo.trades, prices);
  assert.equal(book.value, 1350675);
  assert.equal(book.cost, 1195500);
  assert.equal(book.unrealized, 155175);
  assert.deepEqual(
    demo.alerts.map((row) => alertReached(row, prices)),
    [true, false],
  );
});

test("fixed watchlist carries the oldest update time and exact ticks", () => {
  const parsed = normalizeQuotes(quotes(), now);
  assert.equal(parsed.prices.BTC, 100123);
  assert.equal(parsed.asOf, now - 7000);
  assert.equal(parsed.changes.BTC, null);
  assert.equal(parsed.changes.ETH, -2.5);
  assert.throws(() => checkQuotes(parsed, now + QUOTE_LIFETIME_MS));
  assert.throws(() => checkQuotes(SAMPLE_QUOTES, now));
});

test("invalid or incomplete snapshots never silently mark missing assets to zero", () => {
  const body = quotes();
  for (const changes of [
    { usd: 0 },
    { usd: "123" },
    { usd: Infinity },
    { last_updated_at: now / 1000 + 120 },
    { last_updated_at: 0 },
    { usd_24h_change: -101 },
  ]) {
    assert.throws(() =>
      normalizeQuotes(
        { ...body, bitcoin: { ...body.bitcoin, ...changes } },
        now,
      ),
    );
  }
  delete body.ethereum;
  assert.throws(() => normalizeQuotes(body, now));
  assert.throws(() => normalizeMarket([]));
  assert.throws(() =>
    normalizeMarket([{ ...markets()[0], current_price: "$3" }]),
  );
  assert.throws(() => normalizeMarket([...markets(), null]));
});

function freshHandler() {
  delete require.cache[require.resolve("../api/quotes")];
  return require("../api/quotes");
}
async function request(handler, url = "/api/quotes", method = "GET") {
  const headers = {};
  let body;
  const res = {
    setHeader(key, value) {
      headers[key] = value;
    },
    end(value) {
      body = JSON.parse(value);
    },
  };
  await handler(
    { url, method, headers: { authorization: "do not forward" } },
    res,
  );
  return { headers, body, status: res.statusCode };
}

test("method, duplicate and out-of-range parameters are rejected before fetch", async (t) => {
  const handler = freshHandler();
  const call = t.mock.method(global, "fetch", async () => {
    throw Error("unexpected");
  });
  assert.equal((await request(handler, "/api/quotes", "POST")).status, 405);
  for (const suffix of [
    "page=-1",
    "page=1&page=2",
    "id=abc",
    "page=0",
    "page=11",
    "page=",
    "x=y&page=2",
  ]) {
    assert.equal((await request(handler, "/api/quotes?" + suffix)).status, 400);
  }
  assert.equal(call.mock.callCount(), 0);
});

test("parallel lookups share warm cache and strip headers", async (t) => {
  const handler = freshHandler();
  const call = t.mock.method(global, "fetch", async (url) =>
    Response.json(
      url.includes("markets")
        ? markets()
        : quotes(Math.floor(Date.now() / 1000) * 1000),
    ),
  );
  const results = await Promise.all([
    request(handler),
    request(handler),
    request(handler, "/api/quotes?page=10"),
  ]);
  assert.deepEqual(
    results.map((r) => r.status),
    [200, 200, 200],
  );
  assert.equal(call.mock.callCount(), 2);
  const [url, options] = call.mock.calls[0].arguments;
  assert.equal(new URL(url).origin, "https://api.coingecko.com");
  assert.deepEqual(options.headers, { accept: "application/json" });
  assert.equal(options.redirect, "error");
  assert.ok(options.signal instanceof AbortSignal);
  assert.match(results[0].headers["Cache-Control"], /s-maxage=60/);
  assert.equal(results[2].body.rows[0].symbol, "BTC");
});

test("rate limits, invalid bodies and transport errors are not cached or disclosed", async (t) => {
  const handler = freshHandler();
  const replies = [
    new Response("rate limit", { status: 429 }),
    new Response("html"),
    Response.json({ private: "x".repeat(140000) }),
    Response.json({}),
  ];
  const call = t.mock.method(global, "fetch", async () => {
    if (replies.length) return replies.shift();
    throw new Error("private upstream message");
  });
  for (let i = 0; i < 5; i++) {
    const result = await request(handler);
    assert.equal(result.status, 503);
    assert.equal(result.headers["Cache-Control"], "no-store");
    assert.doesNotMatch(result.body.error, /private/);
  }
  assert.equal(call.mock.callCount(), 5);
});
