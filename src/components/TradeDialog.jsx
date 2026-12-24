import { useState } from "react";
import {
  parsePrice,
  parseUnits,
  nextPosition,
  valueCents,
  decimal,
} from "../domain/ledger.mjs";
import { useBook } from "../context/BookContext";
import {
  AssetSelect,
  Dialog,
  money,
  problem,
  amountLabel,
  priceLabel,
} from "./UI";

export default function TradeDialog({ initial = "BTC", close }) {
  const { portfolio, quotes, addTrade } = useBook();
  const [symbol, setSymbol] = useState(initial);
  const [side, setSide] = useState("buy");
  const [quantity, setQuantity] = useState("");
  const [price, setPrice] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const holding = portfolio.positions[symbol];
  const quote = quotes.snapshot?.prices[symbol];

  let trade, total, issue;
  try {
    trade = {
      side,
      symbol,
      units: parseUnits(quantity),
      price: parsePrice(price),
    };
    nextPosition(holding, trade);
    total = valueCents(trade.units, trade.price);
  } catch (e) {
    issue = problem(e);
  }
  async function submit(event) {
    event.preventDefault();
    if (issue) {
      setError(issue);
      return;
    }
    setSaving(true);
    try {
      await addTrade(trade);
      close();
    } catch (e) {
      setError(problem(e));
      setSaving(false);
    }
  }
  return (
    <Dialog title="Add paper trade" close={close} locked={saving}>
      <p className="muted">
        Record a simulated trade in USD. No order will be sent.
      </p>
      <form className="stack" onSubmit={submit} onChange={() => setError("")}>
        <fieldset disabled={saving} className="stack">
          <div className="segments" role="group" aria-label="Trade type">
            {["buy", "sell"].map((type) => (
              <button
                key={type}
                type="button"
                aria-pressed={side === type}
                onClick={() => {
                  setSide(type);
                  setError("");
                }}
              >
                {type === "buy" ? "Buy" : "Sell"}
              </button>
            ))}
          </div>
          <AssetSelect
            symbol={symbol}
            onChange={(value) => {
              setSymbol(value);
              setQuantity("");
              setPrice("");
            }}
          />
          <div>
            <label>
              Quantity
              <input
                type="text"
                inputMode="decimal"
                maxLength="24"
                placeholder="0.00"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                required
              />
            </label>
            <div className="hint">
              <span>
                Held · {amountLabel(holding?.units || 0)} {symbol}
              </span>
              {side === "sell" && !!holding?.units && (
                <button
                  className="text-btn"
                  type="button"
                  onClick={() => {
                    setQuantity(amountLabel(holding.units));
                    setError("");
                  }}
                >
                  Sell all
                </button>
              )}
            </div>
          </div>
          <div>
            <label>
              Price per unit (USD)
              <input
                type="text"
                inputMode="decimal"
                maxLength="24"
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                placeholder="0.00"
                required
              />
            </label>
            {quote && (
              <div className="hint">
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => {
                    setError("");
                    setPrice(decimal(quote, 4));
                  }}
                >
                  Use {quotes.snapshot.sample ? "sample" : "quoted"} price ·{" "}
                  {priceLabel(quote)}
                </button>
              </div>
            )}
          </div>
          <div className="row summary-row">
            Trade total<strong>{money(total)}</strong>
          </div>
          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}
          <button type="submit" className="button primary wide">
            {saving ? "Saving…" : side === "buy" ? "Record buy" : "Record sell"}
          </button>
        </fieldset>
      </form>
    </Dialog>
  );
}
