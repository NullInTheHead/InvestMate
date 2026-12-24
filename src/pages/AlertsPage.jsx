import { useState } from "react";
import { BellRing, Pencil, Trash2 } from "lucide-react";
import { useBook } from "../context/BookContext";
import {
  alertReached,
  alertKey,
  parsePrice,
  decimal,
} from "../domain/ledger.mjs";
import { Workspace } from "../components/Layout";
import {
  AssetSelect,
  Dialog,
  Blank,
  Coin,
  problem,
  priceLabel,
} from "../components/UI";

function EditAlert({ initial, close }) {
  const { quotes, book, updateAlert } = useBook();
  const [symbol, setSymbol] = useState(initial?.symbol || "BTC");
  const [direction, setDirection] = useState(initial?.direction || "above");
  const [target, setTarget] = useState(
    initial ? decimal(initial.target, 4) : "",
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const exists = book.alerts.some(
    (row) => row.symbol === symbol && row.direction === direction,
  );
  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await updateAlert({ symbol, direction, target: parsePrice(target) });
      close();
    } catch (e) {
      setError(problem(e));
      setSaving(false);
    }
  }
  return (
    <Dialog
      title={initial ? "Edit alert" : "Add alert"}
      close={close}
      locked={saving}
    >
      <form onSubmit={submit}>
        <fieldset className="stack" disabled={saving}>
          <fieldset disabled={!!initial} className="stack">
            <AssetSelect symbol={symbol} onChange={setSymbol} />
            <label>
              Condition
              <select
                value={direction}
                onChange={(event) => setDirection(event.target.value)}
              >
                <option value="above">At or above</option>
                <option value="below">At or below</option>
              </select>
            </label>
          </fieldset>
          <div>
            <label>
              Target price (USD)
              <input
                type="text"
                inputMode="decimal"
                maxLength="24"
                value={target}
                onChange={(event) => setTarget(event.target.value)}
                placeholder="0.00"
                required
              />
            </label>
            <div className="hint">
              Current {symbol} price ·{" "}
              {priceLabel(quotes.snapshot?.prices[symbol])}
            </div>
          </div>
          {exists && !initial && (
            <p className="notice">
              This will replace the existing {symbol} {direction} alert.
            </p>
          )}
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          <button className="button primary" type="submit">
            {saving ? "Saving…" : exists ? "Update alert" : "Save alert"}
          </button>
        </fieldset>
      </form>
    </Dialog>
  );
}

export default function AlertsPage() {
  const { book, quotes, updateAlert, met } = useBook();
  const [draft, setDraft] = useState(null);
  const [remove, setRemove] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  async function confirm() {
    setSaving(true);
    try {
      await updateAlert(remove, true);
      setRemove(null);
    } catch (e) {
      setError(problem(e));
    } finally {
      setSaving(false);
    }
  }
  return (
    <Workspace
      title="Alerts"
      actionLabel="Add alert"
      onAction={() => setDraft({})}
    >
      {() => (
        <section className="card">
          <div className="card-head">
            <h2>
              Price alerts <span className="number">{book.alerts.length}</span>
            </h2>
            <span className="count-label">
              <BellRing size={16} />
              {met} met
            </span>
          </div>
          <p className="explain">
            Conditions use the displayed snapshot. Refresh prices to check
            again. Alerts stay in this app and never send background
            notifications.
          </p>
          {book.alerts.length ? (
            book.alerts.map((row) => {
              const { symbol, target, direction } = row;
              const hit = alertReached(row, quotes.snapshot?.prices);
              return (
                <div key={alertKey(row)} className="alert-row">
                  <Coin symbol={symbol} />
                  <div className="threshold">
                    <strong>
                      At or {direction} {priceLabel(target)}
                    </strong>
                    <small>
                      Now {priceLabel(quotes.snapshot?.prices[symbol])}
                    </small>
                  </div>
                  <span className={hit ? "tag buy" : "tag"}>
                    {hit === null ? "Paused" : hit ? "Met" : "Waiting"}
                  </span>
                  <div className="actions">
                    <button
                      className="icon-btn"
                      aria-label={"Edit " + symbol + " " + direction + " alert"}
                      onClick={() => setDraft({ initial: row })}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      className="icon-btn"
                      aria-label={
                        "Remove " + symbol + " " + direction + " alert"
                      }
                      onClick={() => {
                        setError("");
                        setRemove(row);
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <Blank title="No alerts yet">
              <p>
                Set a target above or below a price to track its status here.
              </p>
            </Blank>
          )}
          {draft && (
            <EditAlert initial={draft.initial} close={() => setDraft(null)} />
          )}
          {remove && (
            <Dialog
              title="Remove this alert?"
              close={() => setRemove(null)}
              locked={saving}
            >
              <p>
                {remove.symbol} · At or {remove.direction}{" "}
                {priceLabel(remove.target)}
              </p>
              {error && (
                <p role="alert" className="form-error">
                  {error}
                </p>
              )}
              <div className="dialog-actions">
                <button
                  className="button subtle"
                  disabled={saving}
                  onClick={() => setRemove(null)}
                >
                  Cancel
                </button>
                <button
                  className="button danger"
                  onClick={confirm}
                  disabled={saving}
                >
                  Remove alert
                </button>
              </div>
            </Dialog>
          )}
        </section>
      )}
    </Workspace>
  );
}
