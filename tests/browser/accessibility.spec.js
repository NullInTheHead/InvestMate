const { test, expect } = require("@playwright/test");
const { AxeBuilder } = require("@axe-core/playwright");

async function audit(page) {
  await page.locator("html").evaluate(async (root) => {
    await root.ownerDocument.fonts.ready;
  });
  const { violations } = await new AxeBuilder({ page }).analyze();
  const findings = violations.map(({ id, nodes }) => ({
    id,
    selectors: nodes.map((node) => node.target),
  }));
  expect(findings).toEqual([]);
}

test("dashboard and dialogs expose their visible names and readable controls", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByTestId("balance")).toBeVisible();
  await audit(page);
  const bitcoin = page.getByRole("button", { name: /BTC 43.3%/ });
  await bitcoin.click();
  await expect(bitcoin).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("heading", { name: "Allocation" }).hover();
  await expect(page.locator(".donut-total")).toContainText("$5,842.05");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Add trade", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await audit(page);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("account entry uses a main landmark and clear labels", async ({
  page,
}) => {
  await page.goto("/auth");
  await expect(page.getByRole("main")).toBeVisible();
  await audit(page);
});
