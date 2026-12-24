import { useState } from "react";
import { ASSETS } from "../domain/ledger.mjs";
import { money } from "./UI";

export default function Allocation({ portfolio }) {
  const [hovered, select] = useState("");
  const [pinned, pin] = useState("");
  const selected = hovered || pinned;
  const { holdings, value } = portfolio;
  const rows = holdings.map((row) => ({
    ...row,
    share: value ? (100 * row.value) / value : 0,
  }));
  const focus = rows.find((row) => row.symbol === selected);
  let start = 0;
  return (
    <section className="card allocation">
      <h2>Allocation</h2>
      {value > 0 ? (
        <div className="allocation-body">
          <div className="donut">
            <svg viewBox="0 0 200 200" aria-hidden="true">
              {rows.map((row) => {
                const offset = -start;
                start += row.share;
                const gap =
                  rows.length === 1 ? 0 : Math.min(0.62, row.share * 0.12);
                const length = row.share - gap;
                return (
                  <circle
                    key={row.symbol}
                    cx="100"
                    cy="100"
                    r="84"
                    pathLength="100"
                    fill="none"
                    stroke={ASSETS[row.symbol].color}
                    strokeWidth={selected === row.symbol ? 25 : 21}
                    strokeDasharray={length + " " + (100 - length)}
                    strokeDashoffset={offset}
                    transform="rotate(-90 100 100)"
                    opacity={focus && focus.symbol !== row.symbol ? 0.45 : 1}
                    onMouseEnter={() => select(row.symbol)}
                    onMouseLeave={() => select("")}
                  />
                );
              })}
            </svg>
            <div className="donut-total">
              <strong>{focus ? focus.symbol : holdings.length}</strong>
              <span>
                {focus
                  ? money(focus.value)
                  : holdings.length === 1
                    ? "Asset"
                    : "Assets"}
              </span>
            </div>
          </div>
          <ul className="legend">
            {rows.map(({ symbol, share, value: amount }) => (
              <li key={symbol}>
                <button
                  onMouseEnter={() => select(symbol)}
                  onMouseLeave={() => select("")}
                  onFocus={() => select(symbol)}
                  onBlur={() => select("")}
                  aria-pressed={pinned === symbol}
                  onClick={() =>
                    pin((current) => (current === symbol ? "" : symbol))
                  }
                >
                  <span
                    className="dot"
                    style={{ backgroundColor: ASSETS[symbol].color }}
                  />
                  <span>{symbol}</span>
                  <strong>{share.toFixed(1)}%</strong>
                  <span className="sr-only">Current value {money(amount)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="no-chart">
          <span className="ring" aria-hidden="true" />
          <p>
            {!holdings.length
              ? "Record a buy to see your allocation."
              : value === null
                ? "Refresh quotes to see allocation."
                : "All holdings currently round to zero cents."}
          </p>
        </div>
      )}
    </section>
  );
}
