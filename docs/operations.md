# Running InvestMate

Use Node 24, npm and a POSIX terminal. The project contains a Vite React client, one Node function in [api/quotes.js](../api/quotes.js) and [Firestore access rules](../firestore.rules). Install dependencies with `npm ci`. The default demo works without an environment file or a Firebase project.

## Choose a mode

| Mode                   | Records                                                                                                       | Prices                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Public demo            | Local browser storage under `investmate.demo.v1`. If writing fails, the app shows that changes are temporary. | Fictional snapshot initially. Optional refresh via the quote function. Edited prices are temporary. |
| Local emulators        | Local Firebase Auth and Firestore with the fixed project ID `demo-investmate`.                                | Account prices come from the quote function. Browser tests intercept it with deterministic data.    |
| Reviewed cloud project | Explicit project opt-in, Firebase Auth and owner-scoped Firestore records.                                    | A current snapshot is requested on account load. Refresh manually afterward.                        |

Visit `/demo` or a nested page like `/demo/transactions` to work entirely in the browser, even with an active account. Guest changes share the same demo storage as the original sample journal. **Exit demo** returns to `/portfolio` and restores any active account. Sign out before handing a device to someone else.

Signing in opens a separate journal. There is no import from the demo. Signing out closes the account listeners. It does not delete cloud records.

## Local demo and production preview

```sh
npm run dev
```

Use the address printed by Vite. The development server binds to loopback. It forwards the single quote path to the same CommonJS function that runs on Vercel. The function validates the query before dynamically importing shared ES modules.

For a production-style check, stop the development server with Ctrl+C.

```sh
npm run build
npm run preview
```

Visit [the dashboard](http://127.0.0.1:4381/portfolio), then reload [the journal](http://127.0.0.1:4381/transactions). The [local preview](../scripts/preview.js) uses the paths in [vercel.json](../vercel.json). Open [the watchlist endpoint](http://127.0.0.1:4381/api/quotes) to check the provider or [an invalid page](http://127.0.0.1:4381/api/quotes?page=0) for a deterministic 400 response. The host's CDN and protection settings are outside this harness. Stop the preview before running browser tests.

## Local account walkthrough

Install a compatible JDK and Firebase CLI. CI uses Temurin 25 and Firebase CLI 15.40.0. The first emulator run may download its Java archive. No cloud login or deployment is needed.

```sh
npm install --global firebase-tools@15.40.0
firebase emulators:start --only auth,firestore --project demo-investmate
```

Keep this terminal open. From a second project terminal, start the client.

```sh
REACT_APP_USE_EMULATORS=true npm run dev
```

1. Open the printed loopback address. Check for the **Local Firebase emulators** banner. If it is missing, stop before entering credentials.
2. Create an account using a fictional email under `example.test` and a unique test password. Open Portfolio, record a trade, add an alert and reload.
3. On Account, change the profile name and update the password using the current one. Sign out, then sign in with the updated password. Verify your paper journal reappears.
4. Stop both terminals. Emulator data is disposable. Automatic tests clear the isolated emulator database, so do not point them at a shared development session.

The [emulator configuration](../firebase.json) binds Auth to 127.0.0.1:9198 and Firestore to 127.0.0.1:8182. The [backend selector](../src/domain/backend.mjs) refuses emulator mode on other hosts. Setting `REACT_APP_DEMO_ONLY=true` disables all account modes.

## Automated checks

```sh
npm run format
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:browser
npm run test:reviewed
npm run build:emulator
npm run test:firebase
```

If Chrome is already installed, skip the browser download and export `PLAYWRIGHT_CHANNEL=chrome` before running the browser checks. Keep any cloud opt-in unset for these tests. On Linux, a fresh installation may require Playwright's `--with-deps` option.

- [Ledger tests](../tests/ledger.test.js) cover parsing, cents, partial exits, conservation, invalid journals, demo storage and cloud gating.
- [Endpoint tests](../tests/quotes.test.js) stub upstream responses to cover malformed data, cache sharing, invalid methods, unexpected parameters and outages. A [runtime check](../tests/function.test.js) verifies cold startup with synchronous loading of ES modules disabled.
- [Browser checks](../tests/browser/app.spec.js) test the production build, including narrow viewports, CSV downloads, route reloads, price scenarios and an unavailable provider. The public account check is only applicable without emulators. [Automated accessibility checks](../tests/browser/accessibility.spec.js) inspect the dashboard, trade dialog and sign-in page with axe. A clean scan cannot guarantee full accessibility.
- [The review switch test](../scripts/check-reviewed.mjs) builds twice with fictional browser settings and blocks remote requests. A mismatch must disable sign-in and a match must expose it. Both builds must support direct guest navigation. This verifies client selection only.
- `npm run build:emulator` writes a separate client to `build-emulator/`. `npm run test:firebase` starts the isolated services, runs [the rules suite](../tests/firestore.test.mjs) and repeats the browser checks against this client. The authenticated journey runs only here. `npm run emulators` runs the rules suite alone.

## Firestore data contract

All paths below are relative to the Firestore database root.

| Path                                      | Access and purpose                                                                                                  |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `users/{uid}`                             | Owner reads a single profile and writes only `fullName`. Existing legacy fields are preserved.                      |
| `users/{uid}/trades/{id}`                 | Owner reads their journal and appends a trade with a server timestamp. No edits or deletion through client rules.   |
| `users/{uid}/positions/{symbol}`          | Owner reads one balance. Each update must match the next journal entry and leave nonnegative units.                 |
| `users/{uid}/alerts/{symbol}-{direction}` | Owner reads, updates and deletes a bounded target.                                                                  |
| `feedback/{id}`                           | Authenticated user creates a message under their own ID with a server timestamp. Client reads and edits are denied. |

[The repository](../src/domain/repository.mjs) reads the current position inside a Firestore transaction and writes that position and a new immutable trade together. The rules check the resulting pair using [getAfter](https://firebase.google.com/docs/firestore/security/rules-conditions#access_other_documents). A concurrent sale must pass the quantity check again or be rejected. The client derives displays from the journal. It uses the balance document to serialize writes.

## Deployment boundary

Vercel builds the project root with `npm run build` and serves `build/`. The Node function remains under `api/`. Explicit SPA rewrites cover the original paths, including `/crypto-prices`, and leave the API untouched. Deploying static files alone omits the quote service. Never publish `build-emulator/`.

**Public demo** — Leave the review gate unset. You can also force demo mode with `REACT_APP_DEMO_ONLY=true`. No Firebase secret, service account or market API key belongs in this build.

**Separate cloud setup** — Only for a project you administer. Review [the rules](../firestore.rules) against existing collections, test them in emulators, enable email/password authentication and apply the reviewed rules through the project's normal change process. A Vercel build does not install Firestore rules. Verify owner and cross-account access before enabling the client. Use [the example](../.env.example) for local overrides or the corresponding build variables. Set `REACT_APP_FIRESTORE_RULES_PROJECT` to the reviewed Firebase project ID, then rebuild.

Use the default Firestore database and authorize the production hostname in Firebase Authentication. Supply the four browser values listed in the example, leave `REACT_APP_USE_EMULATORS` and `REACT_APP_DEMO_ONLY` unset, and match the review variable exactly to `REACT_APP_FIREBASE_PROJECT_ID`. To disable cloud access in a future build, set `REACT_APP_DEMO_ONLY=true` and rebuild. Existing clients still require server-side protection.

When upgrading an older profile, the app tries nonempty string values in order from `fullName`, `displayName` and `name`. Saving merges only `fullName`. Use fictional emulator records to verify unrelated fields survive. Profile, threshold and feedback writes require server confirmation. A failed profile write does not undo Firebase Authentication registration. Check the rules and retry the profile edit from the account page.

Earlier revisions included Firebase web identifiers. Browser settings are public and cannot authorize access. The matching project ID records operator intent. It cannot verify the remote rules. Any other client can contact Firebase independently. Keep service credentials out of Git and out of all client variables. Review active rules, API restrictions, quotas, retention, deletion and abuse controls before accepting real users. This prototype includes no administrative interface, automated deletion or notification service.
