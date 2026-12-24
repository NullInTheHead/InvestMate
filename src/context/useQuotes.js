import { useCallback, useEffect, useRef, useState } from "react";
import { SAMPLE_QUOTES, checkQuotes, fresh } from "../domain/quotes.mjs";

export default function useQuotes(demo) {
  const [snapshot, setSnapshot] = useState(demo ? SAMPLE_QUOTES : null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const active = useRef(null);
  const refresh = useCallback(async () => {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    const timer = setTimeout(() => controller.abort(), 7500);
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/quotes", {
        signal: controller.signal,
        credentials: "omit",
      });
      if (!response.ok) throw new Error();
      const data = checkQuotes(await response.json());
      if (active.current === controller) setSnapshot(data);
    } catch {
      if (active.current === controller)
        setError("Latest prices are unavailable. Try again later.");
    } finally {
      clearTimeout(timer);
      if (active.current === controller) setLoading(false);
    }
  }, []);
  useEffect(() => {
    if (!demo) refresh();
    return () => {
      active.current?.abort();
      active.current = null;
    };
  }, [demo, refresh]);
  useEffect(() => {
    if (!snapshot || snapshot.sample) return;
    const expire = () => {
      if (!fresh(snapshot.asOf)) {
        setSnapshot(null);
        setError("Prices expired. Refresh to value your holdings.");
      }
    };
    const timer = setInterval(expire, 15000);
    document.addEventListener("visibilitychange", expire);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", expire);
    };
  }, [snapshot]);
  function useSamples() {
    active.current?.abort();
    active.current = null;
    setLoading(false);
    setSnapshot(SAMPLE_QUOTES);
    setError("");
  }
  function scenario(symbol, price) {
    setSnapshot((previous) =>
      previous?.sample
        ? {
            ...previous,
            scenario: true,
            prices: { ...previous.prices, [symbol]: price },
            changes: { ...previous.changes, [symbol]: null },
          }
        : previous,
    );
  }
  return { snapshot, refresh, loading, error, useSamples, scenario };
}
