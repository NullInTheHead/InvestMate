const { test, expect } = require("@playwright/test");
const { randomUUID } = require("node:crypto");
const { SAMPLE_QUOTES } = require("../../src/domain/quotes.mjs");
const emulated = process.env.REACT_APP_USE_EMULATORS === "true";
const button = (page, name) => page.getByRole("button", { name, exact: true });
const link = (page, name) => page.getByRole("link", { name });
const heading = (page, name) =>
  page.getByRole("heading", { name, exact: true });
const prices = () => ({
  prices: SAMPLE_QUOTES.prices,
  changes: SAMPLE_QUOTES.changes,
  asOf: Date.now(),
});

test.beforeEach(async ({ page }) => {
  // Keep CI deterministic. Auth and data flow to loopback emulators only.
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== "127.0.0.1") return route.abort();
    if (url.pathname === "/api/quotes") {
      const pageNumber = url.searchParams.get("page");
      const rows = [
        {
          id: "coin-" + pageNumber,
          name: "Listing " + pageNumber,
          symbol: "TEST",
          price: 12,
          change: 2,
          asOf: Date.now(),
        },
      ];
      return route.fulfill({
        json: pageNumber
          ? {
              rows: Array(10)
                .fill(null)
                .map((_, i) => ({
                  ...rows[0],
                  id: rows[0].id + "-" + i,
                  name: rows[0].name + "." + i,
                })),
            }
          : prices(),
      });
    }
    return route.continue();
  });
});
async function buy(page, symbol = "ETH", qty = "0.1", price = "2000") {
  await button(page, "Add trade").click();
  await page
    .getByRole("combobox", { name: "Asset", exact: true })
    .selectOption(symbol);
  await page.getByLabel("Quantity", { exact: true }).fill(qty);
  await page.getByLabel("Price per unit (USD)").fill(price);
  await button(page, "Record buy").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}
async function createAlert(page) {
  await button(page, "Add alert").click();
  await page.getByLabel("Target price (USD)").fill("58420.50");
  await button(page, "Update alert").or(button(page, "Save alert")).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

test("demo trade, reload, filters, CSV and reset use one journal", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByTestId("balance")).toHaveText("$13,506.75");
  await buy(page);
  await expect(page.getByTestId("balance")).toHaveText("$13,781.40");
  await expect(page.getByText("$12,155.00")).toBeVisible();
  await link(page, "Transactions").click();
  await page.reload();
  await expect(page.locator(".activity tbody tr")).toHaveCount(6);
  await page.getByLabel("Filter by asset").selectOption("ETH");
  await expect(page.locator(".activity tbody tr")).toHaveCount(2);
  const download = page.waitForEvent("download");
  await button(page, "Export CSV").click();
  const file = await download;
  const csv = require("node:fs").readFileSync(await file.path(), "utf8");
  expect(csv.split("\r\n")).toHaveLength(3);
  expect(csv).toContain(",ETH,buy,0.1,2000,200");
  await page.getByLabel("Filter by side").selectOption("sell");
  await expect(heading(page, "No matching trades")).toBeVisible();
  await button(page, "Reset demo").click();
  await button(page, "Restore demo").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await link(page, "Portfolio").click();
  await expect(page.getByTestId("balance")).toHaveText("$13,506.75");
});

test("mobile entry rejects overselling and can close a position", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto("/portfolio");
  await button(page, "Record BTC trade").click();
  await button(page, "Sell").click();
  await page.getByLabel("Quantity", { exact: true }).fill("0.10000001");
  await page.getByLabel("Price per unit (USD)").fill("50000");
  await button(page, "Record sell").click();
  await expect(page.getByRole("alert")).toContainText("more than you hold");
  await button(page, "Sell all").click();
  await button(page, "Record sell").click();
  await expect(page.getByTestId("balance")).toHaveText("$7,664.70");
  await expect(page.getByText("+$308.00")).toBeVisible();
  await expect(button(page, "Record BTC trade")).toHaveCount(0);
});

test("threshold equality, sample price changes, persistence and removal", async ({
  page,
}) => {
  await page.goto("/alerts");
  await createAlert(page);
  await page.reload();
  await expect(page.getByText("2 met", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Price settings/ }).click();
  await page.getByLabel("Sample price (USD)").fill("50000");
  await button(page, "Apply sample price").click();
  await expect(page.getByText("1 met", { exact: true })).toBeVisible();
  await button(page, "Remove BTC above alert").click();
  await button(page, "Remove alert").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".alert-row")).toHaveCount(1);
});

test("quotes fail safely and can be replaced by a fresh complete snapshot", async ({
  page,
}) => {
  await page.route(
    "**/api/quotes",
    (route) => route.fulfill({ status: 503, json: {} }),
    { times: 1 },
  );
  await page.goto("/crypto-prices");
  await expect(page).toHaveURL(/\/market$/);
  await button(page, "Refresh prices").click();
  await expect(page.getByText(/Sample prices remain active/)).toBeVisible();
  await button(page, "Retry").click();
  await expect(page.getByText(/CoinGecko snapshot/)).toBeVisible();
  await button(page, "Load CoinGecko listings").click();
  await expect(page.getByText("Listing 1.0", { exact: false })).toBeVisible();
  await button(page, "Next").click();
  await expect(page.getByText("Listing 2.0", { exact: false })).toBeVisible();
});

test("every page reloads via the SPA and fits narrow devices", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of [
      "/portfolio",
      "/market",
      "/transactions",
      "/alerts",
      "/support",
      "/privacy",
      "/account",
    ]) {
      await page.goto(path);
      await expect(page.locator("h1")).toBeVisible();
      expect(
        await page.locator("html").evaluate((root) => root.scrollWidth),
        path,
      ).toBeLessThanOrEqual(width);
    }
  }
  expect(errors).toEqual([]);
});

test("default build stays offline for account services", async ({ page }) => {
  test.skip(emulated, "This build intentionally uses local emulators.");
  const outgoing = [];
  page.on("request", (req) => {
    if (new URL(req.url()).hostname !== "127.0.0.1") outgoing.push(req.url());
  });
  await page.goto("/account");
  await expect(heading(page, "Demo mode")).toBeVisible();
  await expect(page.locator("input")).toHaveCount(0);
  expect(outgoing).toHaveLength(0);
});

test("corrupt demo storage can be restored without touching unrelated data", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.setItem("investmate.demo.v1", "bad data");
    localStorage.setItem("unrelated", "keep");
  });
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("could not be read");
  await button(page, "Reset demo").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Restore demo" })
    .click();
  await expect(page.getByTestId("balance")).toHaveText("$13,506.75");
  expect(await page.evaluate(() => localStorage.getItem("unrelated"))).toBe(
    "keep",
  );
});

test("emulators persist paper entries, profile changes, feedback and a reauthenticated password", async ({
  page,
}) => {
  test.skip(!emulated, "Only run with the isolated emulator build.");
  const email = randomUUID() + "@example.test";
  const password = randomUUID();
  const changed = randomUUID();
  await page.goto("/auth");
  await expect(page.getByText(/Local Firebase emulators/)).toBeVisible();
  await button(page, "New to InvestMate? Create account").click();
  await page.getByLabel("Full name").fill("Demo Tester");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await button(page, "Create account").click();
  await expect(heading(page, "Account")).toBeVisible();
  await expect(page.getByLabel("Full name")).toHaveValue("Demo Tester");
  await page.getByLabel("Full name").fill("Updated Tester");
  await button(page, "Save profile").click();
  await expect(page.getByText("Profile saved.")).toBeVisible();
  await page.getByLabel("Message").fill("Emulator feedback");
  await button(page, "Send feedback").click();
  await expect(page.getByText("Feedback submitted.")).toBeVisible();
  await page.getByLabel("Current password").fill(password);
  await page.getByLabel("New password").fill(changed);
  await button(page, "Update password").click();
  await expect(page.getByText("Password updated.")).toBeVisible();
  await link(page, "Portfolio").click();
  await expect(heading(page, "No open positions")).toBeVisible();
  await buy(page);
  await expect(page.getByTestId("balance")).toHaveText("$274.65");
  await link(page, "Alerts").click();
  await createAlert(page);
  await page.reload();
  await expect(page.locator(".alert-row")).toHaveCount(1);
  await link(page, "Account").click();
  await button(page, "Sign out").click();
  await expect(heading(page, "Welcome back")).toBeVisible();
  await link(page, "Continue with the demo").click();
  await expect(page.getByTestId("balance")).toHaveText("$13,506.75");
  await link(page, "Exit demo").click();
  await link(page, "Sign in").click();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(changed);
  await button(page, "Sign in").click();
  await expect(page.getByTestId("balance")).toHaveText("$274.65");
  await link(page, "Account").click();
  await expect(page.getByLabel("Full name")).toHaveValue("Updated Tester");
});

test("the dedicated guest tour is reloadable without account requests", async ({
  page,
}) => {
  const accountRequests = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (
      url.port === "9198" ||
      url.port === "8182" ||
      url.hostname !== "127.0.0.1" ||
      /\/assets\/(?:account|records|app)-/.test(url.pathname)
    )
      accountRequests.push(url.pathname);
  });
  await page.goto("/demo");
  await expect(page.getByTestId("balance")).toHaveText("$13,506.75");
  await buy(page);
  await link(page, "Transactions").click();
  await expect(page).toHaveURL(/\/demo\/transactions$/);
  await page.reload();
  await expect(page.locator(".activity tbody tr")).toHaveCount(6);
  await link(page, "Portfolio").click();
  await expect(page.getByTestId("balance")).toHaveText("$13,781.40");
  expect(accountRequests).toEqual([]);
});

test("a signed-in visitor can play with the demo and return to untouched records", async ({
  page,
}) => {
  test.skip(!emulated, "Uses the isolated Auth emulator.");
  await page.goto("/auth");
  await button(page, "New to InvestMate? Create account").click();
  await page.getByLabel("Full name").fill("Demo visitor");
  await page.getByLabel("Email address").fill(randomUUID() + "@example.test");
  await page.getByLabel("Password", { exact: true }).fill(randomUUID());
  await button(page, "Create account").click();
  await link(page, "Portfolio").click();
  await buy(page);
  await expect(page.getByTestId("balance")).toHaveText("$274.65");
  await link(page, "Explore guest demo").click();
  await expect(page.getByTestId("balance")).toHaveText("$13,506.75");
  await buy(page);
  await expect(page.getByTestId("balance")).toHaveText("$13,781.40");
  await link(page, "Exit demo").click();
  await expect(page.getByTestId("balance")).toHaveText("$274.65");
  await link(page, "Transactions").click();
  await expect(page.locator(".activity tbody tr")).toHaveCount(1);
});
