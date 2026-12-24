import { useEffect, useRef, useState } from "react";
import { ArrowLeftRight, ArrowRight, ArrowLeft, RefreshCw } from "lucide-react";
import { Workspace } from "../components/Layout";
import { Coin, Change, priceLabel, quoteTime } from "../components/UI";
import { useBook } from "../context/BookContext";
import { SYMBOLS } from "../domain/ledger.mjs";
import { fresh } from "../domain/quotes.mjs";

const marketPrice = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 8,
});

function MarketBrowser() {
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const active = useRef(null);
  useEffect(() => () => active.current?.abort(), []);
  async function load(next) {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    const timer = setTimeout(() => controller.abort(), 7500);
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/quotes?page=" + next, {
        signal: controller.signal,
        credentials: "omit",
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (!data.rows?.length || !data.rows.every((row) => fresh(row.asOf)))
        throw new Error();
      setRows(data.rows);
      setPage(next);
    } catch {
      setError("Market listings unavailable. Try again later.");
    } finally {
      clearTimeout(timer);
      setLoading(false);
    }
  }
  return (
    <section className="card">
      <div className="card-head">
        <h2>Market explorer</h2>
        {page > 0 && (
          <button
            className="text-btn"
            onClick={() => load(page)}
            disabled={loading}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        )}
      </div>
      <p className="explain">
        Browse up to 100 assets ranked by market cap on CoinGecko. These
        read-only listings are separate from your portfolio prices.
      </p>
      {error && (
        <p className="form-error padded" role="alert">
          {error}
        </p>
      )}
      {!page ? (
        <div className="padded">
          <button
            className="button subtle"
            disabled={loading}
            onClick={() => load(1)}
          >
            {loading ? "Loading…" : "Load CoinGecko listings"}
          </button>
        </div>
      ) : (
        <>
          <div className="table-wrap">
            <table className="market-table">
              <thead>
                <tr>
                  <th>Asset</th>
                  <th>USD price</th>
                  <th>24h change</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <th scope="row">
                      {row.name}
                      <small>{row.symbol}</small>
                    </th>
                    <td data-label="USD price">
                      {marketPrice.format(row.price)}
                    </td>
                    <td data-label="24h change">
                      <Change value={row.change} />
                    </td>
                    <td data-label="Updated">{quoteTime(row.asOf)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pagination">
            <button
              className="button subtle"
              disabled={page === 1 || loading}
              onClick={() => load(page - 1)}
            >
              <ArrowLeft size={16} />
              Prev
            </button>
            <span>{loading ? "Loading…" : "Page " + page + " of 10"}</span>
            <button
              className="button subtle"
              disabled={page === 10 || loading || rows.length < 10}
              onClick={() => load(page + 1)}
            >
              Next
              <ArrowRight size={16} />
            </button>
          </div>
        </>
      )}
    </section>
  );
}

export default function Market() {
  const { quotes } = useBook();
  const { snapshot } = quotes;
  return (
    <Workspace title="Market">
      {({ trade }) => (
        <>
          <section className="card">
            <div className="card-head">
              <h2>Tracked assets</h2>
              <button
                onClick={quotes.refresh}
                className="text-btn"
                disabled={quotes.loading}
              >
                <RefreshCw size={16} />
                Refresh prices
              </button>
            </div>
            <p className="explain">
              {snapshot?.sample
                ? "Fictional USD prices for the demo."
                : snapshot
                  ? "CoinGecko snapshot · Oldest update " +
                    quoteTime(snapshot.asOf) +
                    "."
                  : "Quotes are unavailable."}{" "}
              Holdings and alert conditions use these same prices.
            </p>
            <div className="table-wrap">
              <table className="tracker">
                <thead>
                  <tr>
                    <th>Asset</th>
                    <th>USD price</th>
                    <th>24h change</th>
                    <th>Paper trade</th>
                  </tr>
                </thead>
                <tbody>
                  {SYMBOLS.map((symbol) => (
                    <tr key={symbol}>
                      <th scope="row">
                        <Coin symbol={symbol} />
                      </th>
                      <td data-label="USD price">
                        <strong>{priceLabel(snapshot?.prices[symbol])}</strong>
                      </td>
                      <td data-label="24h change">
                        <Change value={snapshot?.changes[symbol]} />
                      </td>
                      <td className="row-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => trade(symbol)}
                          aria-label={"Record " + symbol + " trade"}
                        >
                          <ArrowLeftRight size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <MarketBrowser />
        </>
      )}
    </Workspace>
  );
}
