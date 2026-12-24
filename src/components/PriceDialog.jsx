import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { parsePrice, decimal } from "../domain/ledger.mjs";
import { useBook } from "../context/BookContext";
import { AssetSelect, Dialog, quoteTime, problem } from "./UI";

export default function PriceDialog({ close }) {
  const { demo, quotes } = useBook();
  const { snapshot, refresh, loading, error, useSamples, scenario } = quotes;
  const [symbol, setSymbol] = useState("BTC");
  const [price, setPrice] = useState("");
  const [issue, setIssue] = useState("");
  const sample = snapshot?.sample;
  function apply(event) {
    event.preventDefault();
    try {
      scenario(symbol, parsePrice(price));
      close();
    } catch (e) {
      setIssue(problem(e));
    }
  }
  return (
    <Dialog title="Price settings" close={close}>
      <div className="stack">
        <p className="muted">
          {sample
            ? "Sample prices are fictional."
            : "Quotes come from CoinGecko."}{" "}
          Refresh requests all eight USD quotes. Prices can be cached and expire
          after 15 minutes. Alerts update only in this app.
        </p>
        {snapshot && !sample && (
          <p>Oldest quote · {quoteTime(snapshot.asOf)}</p>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button
          className="button primary wide"
          onClick={refresh}
          disabled={loading}
        >
          <RefreshCw size={16} />
          {loading ? "Refreshing…" : "Refresh from CoinGecko"}
        </button>
        {demo && (!sample || snapshot?.scenario) && (
          <button className="button subtle" onClick={useSamples}>
            Restore sample prices
          </button>
        )}
        {demo && sample && (
          <form onSubmit={apply} className="stack separated">
            <div>
              <h3>Try a different price</h3>
              <p className="muted">
                See how holdings and alerts change. This adjustment lasts until
                you reload or replace prices.
              </p>
            </div>
            <AssetSelect
              symbol={symbol}
              onChange={(value) => {
                setSymbol(value);
                setPrice("");
                setIssue("");
              }}
            />
            <label>
              Sample price (USD)
              <input
                value={price}
                type="text"
                inputMode="decimal"
                maxLength="24"
                placeholder={decimal(snapshot.prices[symbol], 4)}
                onChange={(event) => setPrice(event.target.value)}
                required
              />
            </label>
            {issue && (
              <p role="alert" className="form-error">
                {issue}
              </p>
            )}
            <button className="button subtle" type="submit" disabled={loading}>
              Apply sample price
            </button>
          </form>
        )}
      </div>
    </Dialog>
  );
}
