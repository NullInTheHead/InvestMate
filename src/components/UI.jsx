import { useEffect, useId, useRef } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  X,
  RefreshCw,
  FlaskConical,
  CloudOff,
} from "lucide-react";
import { ASSETS, SYMBOLS, LedgerError, decimal } from "../domain/ledger.mjs";
import { useBook } from "../context/BookContext";

const currency = new Intl.NumberFormat("en-US", {
  currency: "USD",
  style: "currency",
});
const ticks = new Intl.NumberFormat("en-US", {
  currency: "USD",
  style: "currency",
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});
export const money = (cents) =>
  cents == null ? "—" : currency.format(cents / 100);
export const priceLabel = (value) =>
  value == null ? "—" : ticks.format(value / 10000);
export const amountLabel = (value) => decimal(value, 8);
export const when = (value) =>
  new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(value);
export const quoteTime = (value) =>
  new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(value);
export const signed = (value) => (value > 0 ? "+" : "") + money(value);
export const pct = (value) =>
  value == null ? "—" : (value > 0 ? "+" : "") + value.toFixed(2) + "%";
export const tone = (value) =>
  value > 0 ? "positive" : value < 0 ? "negative" : "neutral";
export const problem = (error) =>
  error instanceof LedgerError
    ? error.message
    : "Couldn’t save. Check your connection and account permissions, then review the latest entries.";

export function Change({ value }) {
  const Arrow = value < 0 ? ArrowDownRight : ArrowUpRight;
  return (
    <span className={"change " + tone(value)}>
      {!!value && <Arrow size={15} aria-hidden="true" />}
      {pct(value)}
    </span>
  );
}
export function Coin({ symbol }) {
  const { name, color } = ASSETS[symbol];
  return (
    <span className="coin">
      <span
        className="coin-mark"
        style={{ backgroundColor: color }}
        aria-hidden="true"
      >
        {symbol === "BTC" ? (
          <b>₿</b>
        ) : symbol === "ETH" ? (
          <svg viewBox="0 0 24 24">
            <path fill="white" d="M12 1 5 12l7 4 7-4zM5 14l7 9 7-9-7 4z" />
            <path d="M12 1v15l7-4zm0 17v5l7-9z" fill="#becdff" />
          </svg>
        ) : symbol === "SOL" ? (
          <svg viewBox="0 0 24 24">
            <path
              fill="white"
              d="M5 4h17l-3 4H2zm-3 6h17l3 4H5zm3 6h17l-3 4H2z"
            />
          </svg>
        ) : symbol === "LINK" ? (
          <svg viewBox="0 0 24 24">
            <path
              fill="none"
              stroke="white"
              strokeWidth="3"
              d="m12 2 8.5 5v10L12 22 3.5 17V7z"
            />
          </svg>
        ) : (
          symbol.slice(0, 1)
        )}
      </span>
      <span className="coin-label">
        {name}
        <small>{symbol}</small>
      </span>
    </span>
  );
}
export function AssetSelect({ symbol, onChange }) {
  return (
    <label>
      Asset
      <select value={symbol} onChange={(event) => onChange(event.target.value)}>
        {SYMBOLS.map((id) => (
          <option key={id} value={id}>
            {ASSETS[id].name} ({id})
          </option>
        ))}
      </select>
    </label>
  );
}

export function Dialog({ title, children, close, locked = false }) {
  const element = useRef();
  const id = useId();
  useEffect(() => {
    const node = element.current;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      className="modal"
      aria-labelledby={id}
      ref={element}
      onCancel={(event) => {
        event.preventDefault();
        if (!locked) close();
      }}
    >
      <div className="dialog-heading">
        <h2 id={id}>{title}</h2>
        <button
          type="button"
          className="icon-btn"
          aria-label="Close"
          disabled={locked}
          onClick={close}
        >
          <X size={19} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function QuoteButton({ onClick }) {
  const { quotes } = useBook();
  const { snapshot, loading } = quotes;
  const Icon = loading
    ? RefreshCw
    : snapshot?.sample
      ? FlaskConical
      : snapshot
        ? RefreshCw
        : CloudOff;
  const label = loading
    ? "Refreshing…"
    : snapshot?.scenario
      ? "Edited prices"
      : snapshot?.sample
        ? "Sample prices"
        : snapshot
          ? quoteTime(snapshot.asOf)
          : "No prices";
  return (
    <button
      type="button"
      className="button subtle quote-btn"
      onClick={onClick}
      aria-label={"Price settings, " + label}
    >
      <Icon size={16} aria-hidden="true" />
      {label}
    </button>
  );
}

export function Blank({ title, children }) {
  return (
    <div className="blank">
      <h3>{title}</h3>
      {children}
    </div>
  );
}
