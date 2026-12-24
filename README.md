# InvestMate

A React prototype for exploring market prices and portfolio layouts. It combines account screens, public market data and example holdings in one interface.

[Portfolio case study](https://nullinthehead.github.io/DA-Portfolio/projects/investmate/) · [Routes](src/App.js) · [Market page](src/pages/Market.jsx) · [Account page](src/pages/Account.jsx)

## Where the numbers come from

| View | Data source | Behaviour |
|---|---|---|
| Markets | CoinGecko API | The [market table](src/pages/Market.jsx) requests paginated prices. Availability depends on the external service. |
| Portfolio | Sample values | [Holdings](src/components/PortfolioSection.jsx) and the [Recharts allocation chart](src/components/VisualInsights.jsx) use separate example data. |
| Transactions and alerts | React state | [Trades](src/pages/Transactions.jsx) and [alert entries](src/pages/AlertsPage.jsx) live in the current view. Refreshing can discard changes. |
| Account | Firebase | [Authentication](src/context/AuthContext.jsx) and [Firestore integration](src/firebase.js) support the account screens. |

The app has no brokerage connection. The forms do not place orders or send background alerts, and the sample allocation does not reflect a user’s actual investments.

## Local setup

Use Node.js and npm. For a separate development instance, configure Firebase email/password sign-in and Firestore in a project you control. Provide the web app settings via `.env.local` using the `REACT_APP_FIREBASE_*` names read in [src/firebase.js](src/firebase.js). Browser configuration is public to anyone loading the app. Keep server credentials out of the frontend.

```sh
npm ci
npm start
```

Open the local address printed by React Scripts. Run `npm run build` for a static production bundle. A simple check is to open the market view, add a transaction, then refresh and compare it with the fixed holdings.

## Next engineering step

Derive holdings and allocations from a single persisted transaction history. That would let a test reconcile the displayed quantities, cost basis and chart against the same records.
