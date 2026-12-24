# InvestMate

A paper portfolio for exploring how a trade changes the value, cost and allocation of crypto holdings. Start with five fictional entries or use a separate Firebase account in a configured environment. The app never connects to a broker or wallet.

[Open the guest tour](https://invest-mate-five.vercel.app/demo) · [Workspace](https://invest-mate-five.vercel.app/portfolio) · [Portfolio case study](https://nullinthehead.github.io/DA-Portfolio/projects/investmate/) · [Accounting examples](docs/ledger.md) · [Development and deployment](docs/operations.md) · [Test workflow](.github/workflows/verify.yml)

![InvestMate demo with a holdings balance, asset allocation and per-asset returns](docs/portfolio.png)

## Try the demo

Use Node.js 24 and npm. The public demo needs no account, API key or paid service.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. The starting portfolio uses fictional prices and holds **$13,506.75** of assets. Trades and alert settings stay in this browser profile while site storage is available.

1. Choose **Add trade**. Buy 0.1 ETH at $2,000 per unit. Holdings value becomes $13,781.40 at the sample price. Cost basis rises by $200.
2. Open **Transactions**, reload, filter to ETH and export the matching trades as CSV. The ledger is append-only.
3. Open **Alerts**. The sample SOL condition is met at $132.80. Choose **Sample prices**, set SOL to $140 and check the alert again. A price scenario lasts until reload, reset or refresh.
4. Open **Market** to request current CoinGecko prices. The separate market explorer shows additional read-only listings. **Reset demo** restores the original trades, alerts and prices.

## What runs where

| Area           | Implementation                                                                                                                                                                                                                                  |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Portfolio      | [One ledger](src/domain/ledger.mjs) computes remaining cost, realized gains, open units and current value. The table and [allocation ring](src/components/Allocation.jsx) receive the same marked holdings.                                     |
| Prices         | The [quote function](api/quotes.js) requests a fixed watchlist or one bounded market page. It validates responses, caches briefly and exposes neither individual portfolios nor arbitrary upstream URLs.                                        |
| Alerts         | Each target is checked against the displayed price, including equality. Stale or missing account quotes pause the comparison. There is no background monitoring or messaging.                                                                   |
| Accounts       | [Firebase Authentication](src/cloud/account.js) supports email sign-in, sign-up, profile changes and password updates with reauthentication. [Firestore](src/domain/repository.mjs) persists private trades, balances, thresholds and feedback. |
| Access control | [Rules](firestore.rules) enforce ownership, immutable entries and atomic balance changes. [Emulator tests](tests/firestore.test.mjs) check denied writes and concurrent sales.                                                                  |

**Cloud access defaults to off.** The demo works without a local environment file. A cloud build requires browser settings plus a separate project-specific opt-in after reviewing and applying the rules. The dedicated `/demo` route skips Firebase even when the browser has an active account. **Exit demo** returns to the workspace. Sign out before sharing your device. Use [the local emulator walkthrough](docs/operations.md) to try accounts with fictional credentials.

## Verify

```sh
npm run format
npm run lint
npm test
npm run build
npm run preview
```

The preview serves the finished build and quote endpoint at [127.0.0.1:4381](http://127.0.0.1:4381). Stop it before running the [Playwright and Firebase tests](docs/operations.md#automated-checks). The integration suites use local services and controlled responses for price data.

## Limits

The journal tracks eight assets in USD, with up to 250 entries and 10,000 units held per asset. It uses weighted-average book cost and cent rounding. It omits fees, taxes, cash, transfers, exchange execution and tax-lot reporting. Quotes can be delayed or unavailable. This project is for paper tracking only.
