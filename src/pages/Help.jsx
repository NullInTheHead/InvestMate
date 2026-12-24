import { Link } from "react-router-dom";

export default function Help({ privacy = false }) {
  return (
    <section className="card reading">
      <h1>{privacy ? "Privacy and storage" : "How InvestMate works"}</h1>
      {privacy ? (
        <>
          <h2>When you explore the demo</h2>
          <p>
            Sample transactions and alerts are saved as local site data in this
            browser when you edit them. Anyone using this browser profile can
            see them. Reset the demo to replace changes or clear site storage to
            remove them. Sample price changes only last for this page session.
          </p>
          <h2>When you sign in</h2>
          <p>
            Firebase Authentication manages sign-in and may keep you signed in
            on this device. Sign out on shared computers. Firestore stores your
            profile, paper trades, alerts and any feedback you submit. Signing
            out does not delete account data. This prototype has no self-service
            account deletion.
          </p>
          <h2>When prices load</h2>
          <p>
            The app requests market snapshots through its own quote endpoint.
            The endpoint sends a fixed list of assets or a market page number to
            CoinGecko. It does not include your holdings, account ID or alerts
            in that request. Hosting and authentication providers may receive
            normal connection metadata.
          </p>
          <p>
            Use fictional entries. Keep bank details, exchange credentials and
            wallet secrets out of this app. Downloads remain on your device.
          </p>
        </>
      ) : (
        <>
          <h2>Try a paper trade</h2>
          <p>
            Select Add trade. Buy 0.1 ETH at a price of $2,000. Your ETH
            quantity increases by 0.1 and the cost basis increases by $200. Open
            Transactions to inspect or export it. Reset demo restores the
            original examples.
          </p>
          <h2>Read the numbers</h2>
          <p>
            Holdings value is the current USD value of the assets still held.
            Cost basis is the amount paid for the units remaining. On a sale, a
            proportional share of that cost moves out of the position. Sale
            proceeds less that share give realized profit or loss. Unrealized
            P&amp;L compares current value with remaining cost.
          </p>
          <p>
            For example, buy 2 units at $10, then 1 at $20. Sell 1 at $16. The
            sale releases $13.33 of the $40 cost and realizes $2.67. The
            remaining cost is $26.67. At $15 per unit the remaining two are
            worth $30, an unrealized gain of $3.33.
          </p>
          <h2>Know the limits</h2>
          <p>
            Prices use up to four decimal places and quantities up to eight.
            Each trade must be worth at least $0.01. Recorded trades cannot be
            edited or deleted. Each asset supports 250 trades, up to 10,000
            units held and a maximum unit price of $1,000,000. The model
            excludes fees, taxes, cash balances and deposits.
          </p>
          <h2>Check a price condition</h2>
          <p>
            Set an alert at or above a target. In the demo, open Sample prices
            and change that asset’s price. Check Alerts again. A condition is
            evaluated against the current snapshot, even if it was already true
            when created. No background monitoring or messaging occurs.
          </p>
          <p>
            Refresh requests a USD snapshot from{" "}
            <a href="https://www.coingecko.com/" rel="noreferrer">
              CoinGecko
            </a>
            . Quotes may be delayed. Use this app for paper tracking only.
          </p>
        </>
      )}
      <Link to="/portfolio" className="text-btn">
        Return to portfolio
      </Link>
    </section>
  );
}
