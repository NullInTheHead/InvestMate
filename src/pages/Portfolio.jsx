import { Link } from "react-router-dom";
import { ArrowRight, ArrowLeftRight, WalletMinimal } from "lucide-react";
import { useBook } from "../context/BookContext";
import { Workspace } from "../components/Layout";
import Allocation from "../components/Allocation";
import {
  Coin,
  Blank,
  amountLabel,
  money,
  priceLabel,
  pct,
  signed,
  tone,
  Change,
} from "../components/UI";
import { TradeRows } from "./Transactions";

function Balance({ portfolio }) {
  const { value, unrealized, cost, realized } = portfolio;
  return (
    <section className="balance">
      <svg
        className="contours"
        viewBox="0 0 420 270"
        preserveAspectRatio="xMaxYMid slice"
        aria-hidden="true"
      >
        {Array.from({ length: 27 }, (_, i) => (
          <path
            key={i}
            d={
              "M 0 " +
              (255 + i * 4) +
              " C 142 " +
              (180 + i * 6) +
              ", 190 " +
              (236 - i * 7) +
              ", 258 " +
              (116 - i * 4) +
              " S 393 " +
              (68 - i * 6) +
              ", 443 " +
              (37 - i * 3)
            }
          />
        ))}
      </svg>
      <h2>
        <WalletMinimal size={18} />
        Holdings value <span>USD</span>
      </h2>
      <strong className="balance-total" data-testid="balance">
        {money(value)}
      </strong>
      <div className="pnl">
        {unrealized === null ? (
          <span>Awaiting quotes</span>
        ) : (
          <>
            <span className={"pnl-badge " + tone(unrealized)}>
              {signed(unrealized)}
              {cost > 0 && " (" + pct((100 * unrealized) / cost) + ")"}
            </span>
            <span>Unrealized</span>
          </>
        )}
      </div>
      <dl>
        <div>
          <dt>Cost basis</dt>
          <dd>{money(cost)}</dd>
        </div>
        <div>
          <dt>Realized P&amp;L</dt>
          <dd>{signed(realized)}</dd>
        </div>
      </dl>
    </section>
  );
}

function Holdings({ trade }) {
  const { portfolio, quotes } = useBook();
  const { holdings } = portfolio;
  return (
    <section className="card">
      <div className="card-head">
        <h2>
          Holdings <span className="number">{holdings.length}</span>
        </h2>
        <Link className="text-btn" to="/market">
          View market <ArrowRight size={16} />
        </Link>
      </div>
      {holdings.length === 0 ? (
        <Blank title="No open positions">
          <p>Record your first buy to start tracking a position.</p>
        </Blank>
      ) : (
        <div className="table-wrap">
          <table className="holdings">
            <thead>
              <tr>
                <th>Asset</th>
                <th>Price / 24h</th>
                <th>Quantity</th>
                <th>Cost basis</th>
                <th>Value</th>
                <th>Unrealized P&amp;L</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {holdings.map(({ symbol, units, value, cost, unrealized }) => (
                <tr key={symbol}>
                  <th scope="row">
                    <Coin symbol={symbol} />
                  </th>
                  <td data-label="Price">
                    {priceLabel(quotes.snapshot?.prices[symbol])}
                    <small>
                      <Change value={quotes.snapshot?.changes[symbol]} />
                    </small>
                  </td>
                  <td data-label="Quantity">{amountLabel(units)}</td>
                  <td data-label="Cost basis">{money(cost)}</td>
                  <td data-label="Value">
                    <strong>{money(value)}</strong>
                  </td>
                  <td data-label="Unrealized" className={tone(unrealized)}>
                    {signed(unrealized)}
                    <small>
                      {unrealized !== null && cost > 0
                        ? pct((100 * unrealized) / cost)
                        : "—"}
                    </small>
                  </td>
                  <td className="row-actions">
                    <button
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
      )}
    </section>
  );
}

export default function Portfolio() {
  const { book, portfolio } = useBook();
  return (
    <Workspace title="Portfolio">
      {({ trade }) => (
        <>
          <div className="overview">
            <Balance portfolio={portfolio} />
            <Allocation portfolio={portfolio} />
          </div>
          <Holdings trade={trade} />
          {!!book.trades.length && (
            <section className="card">
              <div className="card-head">
                <h2>Recent transactions</h2>
                <Link className="text-btn" to="/transactions">
                  View all <ArrowRight size={16} />
                </Link>
              </div>
              <TradeRows trades={book.trades} limit={3} />
            </section>
          )}
        </>
      )}
    </Workspace>
  );
}
