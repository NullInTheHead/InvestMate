import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import {
  PieChart,
  ChartNoAxesCombined,
  ArrowLeftRight,
  Bell,
  ArrowRight,
  RotateCcw,
  UserRound,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { guestTour } from "../firebase";
import { useBook } from "../context/BookContext";
import { useAuth } from "../context/AuthContext";
import { Dialog, QuoteButton } from "./UI";
import PriceDialog from "./PriceDialog";
import TradeDialog from "./TradeDialog";

const navigation = [
  ["/portfolio", "Portfolio", PieChart],
  ["/market", "Market", ChartNoAxesCombined],
  ["/transactions", "Transactions", ArrowLeftRight],
  ["/alerts", "Alerts", Bell],
];
function Header() {
  const { currentUser, enabled } = useAuth();
  const { met } = useBook();
  const { pathname } = useLocation();
  return (
    <header className="site-header">
      <div className="wrap header-inner">
        <Link to="/" className="brand">
          <img src="/brand.svg" alt="" width="34" height="34" />
          InvestMate
        </Link>
        <nav aria-label="Main navigation">
          {navigation.map(([href, label, Icon]) => (
            <NavLink
              key={href}
              to={href}
              className={({ isActive }) =>
                isActive || (href === "/portfolio" && pathname === "/")
                  ? "nav-item active"
                  : "nav-item"
              }
            >
              <Icon size={18} aria-hidden="true" />
              {label}
              {href === "/alerts" && met > 0 && (
                <span className="count" aria-label={met + " met"}>
                  {met}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
        {guestTour ? (
          <a className="account-link" href="/portfolio">
            Exit demo <ArrowRight size={16} />
          </a>
        ) : currentUser ? (
          <NavLink className="account-link" to="/account">
            <UserRound size={17} />
            Account
          </NavLink>
        ) : (
          <Link to="/auth" className="account-link">
            {enabled ? "Sign in" : "Account"}
            <ArrowRight size={16} />
          </Link>
        )}
      </div>
    </header>
  );
}
export default function Layout() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main" tabIndex="-1" className="wrap main">
        <Outlet />
      </main>
      <footer className="wrap footer">
        <span>
          <ShieldCheck size={15} /> Paper trades only · No brokerage connection
        </span>
        <span>
          <Link to="/support">How it works</Link>
          <Link to="/privacy">Privacy</Link>
        </span>
      </footer>
    </>
  );
}

export function Workspace({
  title,
  children,
  actionLabel = "Add trade",
  onAction,
}) {
  const { demo, volatile, book, problem, restore, retry, quotes } = useBook();
  const [modal, setModal] = useState("");
  const [asset, setAsset] = useState("BTC");
  const close = () => setModal("");
  const trade = (symbol = "BTC") => {
    setAsset(symbol);
    setModal("trade");
  };
  return (
    <>
      <div className="page-head">
        <div>
          <div className="heading-row">
            <h1>{title}</h1>
            {demo && <span className="demo-tag">Demo</span>}
          </div>
          <div className="scope">
            {demo ? (
              <>
                {volatile ? "Temporary session only" : "Saved in this browser"}
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setModal("reset")}
                  className="text-btn"
                >
                  <RotateCcw size={13} />
                  Reset demo
                </button>
              </>
            ) : (
              <>
                Account workspace <span aria-hidden="true">·</span>
                <a className="text-btn" href="/demo">
                  Explore guest demo
                </a>
              </>
            )}
          </div>
        </div>
        <div className="page-actions">
          <QuoteButton onClick={() => setModal("prices")} />
          <button
            type="button"
            className="button primary"
            disabled={!book}
            onClick={onAction || (() => trade())}
          >
            <Plus size={18} />
            {actionLabel}
          </button>
        </div>
      </div>
      {quotes.error && modal !== "prices" && (
        <div role="status" className="notice">
          {quotes.error}{" "}
          {quotes.snapshot?.sample
            ? "Sample prices remain active."
            : quotes.snapshot
              ? "Showing the previous snapshot."
              : "Market values and alerts are paused."}
          <button
            className="text-btn"
            disabled={quotes.loading}
            onClick={quotes.refresh}
          >
            Retry
          </button>
        </div>
      )}
      {problem ? (
        <div role="alert" className="notice">
          {problem}
          <button
            className="text-btn"
            onClick={() => (demo ? setModal("reset") : retry())}
          >
            {demo ? "Restore demo" : "Reload"}
          </button>
          {!demo && <Link to="/account">Open account</Link>}
        </div>
      ) : book ? (
        children({ trade })
      ) : (
        <div role="status" className="blank">
          Loading your records…
        </div>
      )}
      {modal === "prices" && <PriceDialog close={close} />}
      {modal === "trade" && book && (
        <TradeDialog initial={asset} close={close} />
      )}
      {modal === "reset" && (
        <Dialog close={close} title="Reset this demo?">
          <p className="muted">
            This replaces all demo trades, alerts and prices in this browser
            with the original examples. Account records stay separate.
          </p>
          <div className="dialog-actions">
            <button className="button subtle" onClick={close}>
              Cancel
            </button>
            <button
              className="button primary"
              onClick={async () => {
                await restore();
                close();
              }}
            >
              Restore demo
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
