const BASE = "https://api.coingecko.com/api/v3/";
const TTL = 60_000;
const MAX_BYTES = 128 * 1024;
async function readBody(response) {
  if (
    !response.ok ||
    !response.headers.get("content-type")?.includes("application/json")
  ) {
    throw new Error("Unexpected response.");
  }
  const parts = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.byteLength;
    if (size > MAX_BYTES) throw new Error("Oversized response.");
    parts.push(chunk);
  }
  return JSON.parse(Buffer.concat(parts).toString("utf8"));
}

async function requestMarket(page) {
  // Serverless runtimes can disable synchronous require() of ES modules.
  // Keep startup independent of them and load the shared code with import().
  const [{ ASSETS }, { normalizeQuotes, normalizeMarket }] = await Promise.all([
    import("../src/domain/ledger.mjs"),
    import("../src/domain/quotes.mjs"),
  ]);
  const ids = Object.values(ASSETS)
    .map((asset) => asset.id)
    .join(",");

  // Only an allowlisted page number is forwarded. Never forward client headers.
  const path = page ? "coins/markets" : "simple/price";
  const params = new URLSearchParams(
    page
      ? {
          vs_currency: "usd",
          order: "market_cap_desc",
          page,
          per_page: "10",
          sparkline: "false",
        }
      : {
          vs_currencies: "usd",
          ids,
          include_24hr_change: "true",
          include_last_updated_at: "true",
        },
  );
  const response = await fetch(BASE + path + "?" + params, {
    headers: { accept: "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
  const body = await readBody(response);
  return page ? { rows: normalizeMarket(body) } : normalizeQuotes(body);
}

// Eleven possible cache keys. Simultaneous visitors share the same in-flight
// fetch within a warm function instance. Never retain an upstream error.
const cache = new Map();
async function cached(page) {
  const entry = cache.get(page);
  if (entry && entry.until > Date.now()) return entry.promise;
  const promise = requestMarket(page);
  cache.set(page, { until: Date.now() + TTL, promise });
  try {
    return await promise;
  } catch (error) {
    cache.delete(page);
    throw error;
  }
}

module.exports = async function quotes(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  const send = (status, data) => {
    res.statusCode = status;
    res.end(JSON.stringify(data));
  };
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return send(405, { error: "Use GET." });
  }
  const params = new URL(req.url, "http://localhost").searchParams;
  const page = params.get("page");
  if (params.size && (params.size !== 1 || !/^(?:[1-9]|10)$/.test(page))) {
    return send(400, { error: "Choose one page from 1 to 10." });
  }
  try {
    const data = await cached(page);
    res.setHeader("Cache-Control", "public, max-age=15, s-maxage=60");
    send(200, data);
  } catch {
    send(503, { error: "Market data is unavailable. Please try later." });
  }
};
