# How the portfolio reconciles

A **trade** is one paper purchase or sale. A **position** is the remaining quantity of one asset. A **mark** is the value of that quantity at the selected price. These concepts are separate so refreshing a market price cannot rewrite the journal.

## One input history

```text
Local sample storage  ─┐
                       ├─ confirmed trades ─► replay per symbol ─► cost, units, realized P&L
Firestore snapshots   ─┘                             │
                                                     ▼
Price source ───────────────────────────────────► market value ─► allocation, unrealized P&L
             └──────────────────────────────────► compare with saved alert thresholds
```

[BookContext](../src/context/BookContext.jsx) selects one storage adapter for the current session. A change in authenticated user replaces the provider. The chart and holdings table receive the same summary. The [ledger function](../src/domain/ledger.mjs) uses each asset's consecutive sequence numbers, so clock skew or a different ordering of independent assets does not change the math. The journal reports timestamps separately.

## Fixed-point arithmetic

Trade quantities use eight decimal places. USD prices use four. Values are stored and accumulated as whole cents. The parser accepts plain decimal strings and rejects scientific notation, negative amounts, excess precision and values outside bounds.

For 0.1 ETH at $2,000, the recorded integers are 10,000,000 quantity units and 20,000,000 price ticks. Multiply as BigInt, then divide by 10¹⁰ to obtain 20,000 cents. Multiplying ordinary JavaScript numbers first could silently lose precision on large trades. The code rounds positive products to the nearest cent, with exact halves rounded up. Orders below one cent before rounding are rejected.

Prices are limited to $1,000,000 per unit and holdings to 10,000 units per asset. A single entry is therefore worth at most 10¹² cents. With eight symbols and 250 entries per symbol, even the sum of the absolute trade amounts fits in JavaScript's safe integer range. Market numbers arrive as JSON numbers and are rounded to the nearest supported price tick before valuation.

## Worked sale

| Step          | Units held | Cost still held | Cumulative realized result |
| ------------- | ---------: | --------------: | -------------------------: |
| Buy 2 at $10  |          2 |          $20.00 |                      $0.00 |
| Buy 1 at $20  |          3 |          $40.00 |                      $0.00 |
| Sell 1 at $16 |          2 |          $26.67 |                     +$2.67 |
| Sell 2 at $12 |          0 |           $0.00 |                      $0.00 |

The first sale releases one third of $40, rounded to $13.33. Subtract that from $16 to get $2.67 realized. If the two remaining units are valued at $15 each, the unrealized gain is $30 minus $26.67, or $3.33. Selling the final two releases every remaining cent of cost. The $2.67 loss on the second sale cancels the earlier gain.

The [core tests](../tests/ledger.test.js) check this calculation and the following identity after every trade in a simulated 250-entry sequence.

```text
net spent = purchases − sale proceeds
market value − net spent = realized P&L + unrealized P&L
```

Realized P&L includes closed positions. Portfolio allocation uses current values divided by total holdings value. The printed percentages round independently. If all shares are worth zero cents or if a quote is unavailable, the chart explains why it cannot show a distribution.

## Conditions and quotes

An above alert is met when the current price is greater than or equal to its target. A below alert includes equality in the other direction. At most one threshold per direction and asset can exist. Saving a replacement updates that threshold. A changed condition does not establish that a price crossed the target between observations.

The [quote service](../api/quotes.js) accepts GET requests only. The watchlist uses the [CoinGecko simple-price endpoint](https://docs.coingecko.com/reference/simple-price). The optional [market explorer](https://docs.coingecko.com/reference/coins-markets) accepts a single page number from 1 through 10. It cannot change portfolio prices.

- The upstream URL, assets and request headers are fixed. The service limits requests to five seconds and response bodies to 128 KiB.
- The warm-instance cache can contain one watchlist and ten pages. Concurrent requests share an in-flight lookup for each key. Successful replies permit brief CDN caching. Failed lookups return a generic 503 and are removed from the in-process cache.
- The watchlist requires a valid timestamp and price for every tracked symbol. Its displayed update time is the oldest quote. The browser checks the 15-minute lifetime periodically and when the page regains visibility.
- A failed refresh leaves a valid previous snapshot visible with a warning. An account with no valid quotes can still inspect recorded cost, holdings and realized gains. Sample prices are never substituted into an account.

These are paper calculations. There is no reconciliation with an exchange, tax reporting, custody, payment or trade execution.
