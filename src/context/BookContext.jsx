import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { db } from "../firebase";
import { useAuth } from "./AuthContext";
import useQuotes from "./useQuotes";
import {
  appendDemo,
  changeAlert,
  readDemo,
  starterBook,
  STORAGE_KEY,
} from "../domain/demo.mjs";
import { LedgerError, summarize, alertReached } from "../domain/ledger.mjs";
import { recordTrade, saveAlert, watchBook } from "../domain/repository.mjs";

const BookContext = createContext(null);
export const useBook = () => useContext(BookContext);

function readLocal() {
  let raw;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return { book: starterBook(), volatile: true };
  }
  try {
    return { book: readDemo(raw) };
  } catch {
    return {
      problem:
        "This browser’s saved demo could not be read. Restore the sample to start again.",
    };
  }
}

// The parent keys this provider by UID so a session switch discards all prior
// records, draft values, price scenarios and success notices together.
export function BookProvider({ children }) {
  const { currentUser } = useAuth();
  const uid = currentUser?.uid;
  const demo = !uid;
  const quotes = useQuotes(demo);
  const [state, setState] = useState(() => (demo ? readLocal() : {}));
  const { book, problem, volatile } = state;
  const [reload, setReload] = useState(0);
  const [notice, setNotice] = useState("");
  const noticeTimer = useRef();
  const notify = useCallback((message) => {
    clearTimeout(noticeTimer.current);
    setNotice(message);
    noticeTimer.current = setTimeout(() => setNotice(""), 4500);
  }, []);
  useEffect(() => () => clearTimeout(noticeTimer.current), []);
  useEffect(() => {
    if (demo) {
      const sync = (event) => {
        if (event.key === STORAGE_KEY || event.key === null)
          setState(readLocal());
      };
      window.addEventListener("storage", sync);
      return () => window.removeEventListener("storage", sync);
    }
    setState({});
    let live = true;
    const fail = () => {
      if (live)
        setState({
          problem:
            "We couldn’t load your account records. Check your connection and Firestore permissions.",
        });
    };
    const timeout = setTimeout(fail, 12000);
    const stop = watchBook(
      db,
      uid,
      (next) => {
        clearTimeout(timeout);
        if (live) setState({ book: next });
      },
      fail,
    );
    return () => {
      live = false;
      clearTimeout(timeout);
      stop();
    };
  }, [demo, uid, reload]);

  async function mutateLocal(transform, reset = false) {
    const apply = () => {
      const current = reset || volatile ? state : readLocal();
      if (!reset && !current.book)
        throw new LedgerError("Reload the demo and try again.");
      const next = transform(current.book);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        setState({ book: next });
      } catch {
        setState({ book: next, volatile: true });
      }
    };
    if (navigator.locks) await navigator.locks.request(STORAGE_KEY, apply);
    else apply();
  }
  async function addTrade(trade) {
    if (demo) {
      await mutateLocal((current) =>
        appendDemo(current, trade, crypto.randomUUID(), Date.now()),
      );
    } else await recordTrade(db, uid, trade);
    notify("Paper trade recorded.");
  }
  async function updateAlert(alert, remove = false) {
    if (demo)
      await mutateLocal((current) => changeAlert(current, alert, remove));
    else await saveAlert(db, uid, alert, remove);
    notify(remove ? "Alert removed." : "Price alert saved.");
  }
  async function restore() {
    if (!demo) return;
    await mutateLocal(starterBook, true);
    quotes.useSamples();
    notify("Sample trades, alerts and prices restored.");
  }
  const prices = quotes.snapshot?.prices;
  const portfolio = useMemo(
    () => book && summarize(book.trades, prices),
    [book, prices],
  );
  const met =
    book?.alerts.filter((rule) => alertReached(rule, prices)).length || 0;
  const value = {
    demo,
    book,
    problem,
    volatile,
    portfolio,
    quotes,
    addTrade,
    updateAlert,
    restore,
    retry: () => setReload((n) => n + 1),
    met,
    notify,
  };
  return (
    <BookContext.Provider value={value}>
      {children}
      <div className="toast-zone" role="status">
        {notice && <div className="toast">{notice}</div>}
      </div>
    </BookContext.Provider>
  );
}
