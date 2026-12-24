// Build both sides of the release gate with fake identifiers. No project
// environment file is loaded and the browser cannot contact remote services.
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { build, preview } from "vite";
import { chromium, expect } from "@playwright/test";

const project = "demo-investmate-gate";
Object.assign(process.env, {
  REACT_APP_FIREBASE_API_KEY: "synthetic-only",
  REACT_APP_FIREBASE_PROJECT_ID: project,
  REACT_APP_FIREBASE_AUTH_DOMAIN: "example.invalid",
  REACT_APP_FIREBASE_APP_ID: "1:1234567890:web:demo",
  REACT_APP_USE_EMULATORS: "false",
  REACT_APP_DEMO_ONLY: "false",
});

async function check(browser, reviewedProject) {
  process.env.REACT_APP_FIRESTORE_RULES_PROJECT = reviewedProject;
  const outDir = await mkdtemp(join(tmpdir(), "investmate-test-"));
  const options = { envDir: false, logLevel: "error", build: { outDir } };
  let server, context;
  try {
    await build(options);
    server = await preview({
      ...options,
      preview: { host: "127.0.0.1", port: 4386, strictPort: true },
    });
    const baseURL = "http://127.0.0.1:4386";
    context = await browser.newContext({ baseURL, serviceWorkers: "block" });
    await context.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== baseURL || url.pathname.startsWith("/api/"))
        return route.abort();
      return route.continue();
    });
    const page = await context.newPage();
    await page.goto("/auth");
    const approved = reviewedProject === project;
    await expect(
      page.getByRole("heading", {
        name: approved ? "Welcome back" : "Demo mode",
      }),
    ).toBeVisible();
    await expect(page.getByLabel("Email address")).toHaveCount(
      approved ? 1 : 0,
    );
    await page.goto("/demo/transactions");
    await expect(page.locator(".activity tbody tr")).toHaveCount(5);
    await expect(page.getByRole("link", { name: "Exit demo" })).toBeVisible();
    console.log(
      approved
        ? "Matching project opens account entry."
        : "Mismatched project keeps accounts disabled.",
    );
  } finally {
    await context?.close();
    await server?.close();
    await rm(outDir, { recursive: true, force: true });
  }
}
const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
  args: [
    "--disable-background-networking",
    "--disable-gpu",
    "--renderer-process-limit=1",
  ],
});
try {
  await check(browser, "demo-mismatch");
  await check(browser, project);
} finally {
  await browser.close();
}
