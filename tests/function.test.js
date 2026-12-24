const test = require("node:test");
const assert = require("node:assert/strict");

// npm run test:runtime runs this file with synchronous ESM loading disabled.
// Requiring ES modules at the top of the CommonJS function would fail before
// the handler could validate even a malformed request.
const quotes = require("../api/quotes.js");

async function call(url) {
  let data;
  const res = {
    setHeader() {},
    end(value) {
      data = JSON.parse(value);
    },
  };
  await quotes({ url, method: "GET" }, res);
  return { status: res.statusCode, data };
}

test("serverless entry validates requests and loads the ES price parser on demand", async (t) => {
  const upstream = t.mock.method(global, "fetch", async (url) => {
    const ids = new URL(url).searchParams.get("ids").split(",");
    const last_updated_at = Math.floor(Date.now() / 1000);
    return Response.json(
      Object.fromEntries(ids.map((id) => [id, { usd: 1.25, last_updated_at }])),
    );
  });
  assert.equal((await call("/api/quotes?page=0")).status, 400);
  assert.equal(upstream.mock.callCount(), 0);
  const { data, status } = await call("/api/quotes");
  assert.equal(status, 200);
  assert.equal(Object.keys(data.prices).length, 8);
  assert.equal(data.prices.BTC, 12500);
});
