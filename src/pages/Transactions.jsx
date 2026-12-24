import { useState } from "react";
import { Download } from "lucide-react";
import { useBook } from "../context/BookContext";
import { SYMBOLS, valueCents, decimal } from "../domain/ledger.mjs";
import { Workspace } from "../components/Layout";
import {
  Coin,
  Blank,
  amountLabel,
  money,
  priceLabel,
  when,
} from "../components/UI";

const newestFirst = (a, b) =>
  b.createdAt - a.createdAt || b.sequence - a.sequence;

function download(rows) {
  const header = "timestamp_utc,asset,side,quantity,price_usd,total_usd";
  // Only validated symbols, sides, ISO timestamps and fixed-point numbers.
  const lines = [...rows]
    .sort(newestFirst)
    .map(({ createdAt, symbol, side, units, price }) =>
      [
        new Date(createdAt).toISOString(),
        symbol,
        side,
        amountLabel(units),
        decimal(price, 4),
        decimal(valueCents(units, price), 2),
      ].join(","),
    );
  const file = new Blob([[header, ...lines].join("\r\n")], {
    type: "text/csv;charset=utf-8",
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "investmate-paper-trades.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function TradeRows({ trades, limit }) {
  return (
    <div className="table-wrap">
      <table className="activity">
        <thead>
          <tr>
            <th>Asset</th>
            <th>Date</th>
            <th>Side</th>
            <th>Quantity</th>
            <th>Unit price</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {[...trades]
            .sort(newestFirst)
            .slice(0, limit)
            .map(({ id, symbol, createdAt, side, units, price }) => (
              <tr key={id}>
                <th scope="row">
                  <Coin symbol={symbol} />
                </th>
                <td data-label="Date">
                  <time
                    dateTime={new Date(createdAt).toISOString()}
                    title={new Date(createdAt).toLocaleString()}
                  >
                    {when(createdAt)}
                  </time>
                </td>
                <td data-label="Side">
                  <span className={"tag " + side}>
                    {side === "buy" ? "Buy" : "Sell"}
                  </span>
                </td>
                <td data-label="Quantity">{amountLabel(units)}</td>
                <td data-label="Unit price">{priceLabel(price)}</td>
                <td data-label="Total">
                  <strong>{money(valueCents(units, price))}</strong>
                </td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Transactions() {
  const { book } = useBook();
  const [symbol, setSymbol] = useState("");
  const [side, setSide] = useState("");
  const [count, setCount] = useState(20);
  const filtered = book?.trades.filter(
    (row) => (!symbol || row.symbol === symbol) && (!side || row.side === side),
  );
  return (
    <Workspace title="Transactions">
      {() => (
        <section className="card">
          <div className="card-head">
            <h2>
              Trade history <span className="number">{filtered.length}</span>
            </h2>
            <button
              className="text-btn"
              disabled={!filtered.length}
              onClick={() => download(filtered)}
            >
              <Download size={16} />
              Export CSV
            </button>
          </div>
          <div className="filters">
            <select
              aria-label="Filter by asset"
              value={symbol}
              onChange={(event) => {
                setSymbol(event.target.value);
                setCount(20);
              }}
            >
              <option value="">All assets</option>
              {SYMBOLS.map((id) => (
                <option key={id}>{id}</option>
              ))}
            </select>
            <select
              aria-label="Filter by side"
              value={side}
              onChange={(event) => {
                setSide(event.target.value);
                setCount(20);
              }}
            >
              <option value="">All trades</option>
              <option value="buy">Buys</option>
              <option value="sell">Sells</option>
            </select>
          </div>
          {filtered.length ? (
            <TradeRows trades={filtered} limit={count} />
          ) : (
            <Blank
              title={
                book.trades.length
                  ? "No matching trades"
                  : "Your journal is empty"
              }
            >
              <p>
                {book.trades.length
                  ? "Change the filters to see more trades."
                  : "Use Add trade to record your first paper transaction."}
              </p>
            </Blank>
          )}
          {filtered.length > count && (
            <div className="center">
              <button
                type="button"
                className="button subtle"
                onClick={() => setCount(count + 20)}
              >
                Show more
              </button>
            </div>
          )}
          <p className="card-note">
            Trades are append-only. Export includes every row matching your
            filters. Dates use your local time. CSV timestamps use UTC.
          </p>
        </section>
      )}
    </Workspace>
  );
}
