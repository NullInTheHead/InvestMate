const { defineConfig } = require("@playwright/test");
const port = 4381;
const baseURL = "http://127.0.0.1:" + port;

module.exports = defineConfig({
  testDir: "tests/browser",
  workers: 1,
  timeout: 40000,
  expect: { timeout: 6000 },
  reporter: "list",
  use: {
    baseURL,
    browserName: "chromium",
    actionTimeout: 7000,
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    launchOptions: {
      args: [
        "--disable-background-networking",
        "--disable-gpu",
        "--renderer-process-limit=2",
      ],
    },
  },
  webServer: {
    command: "node scripts/preview.js",
    env: { PORT: String(port) },
    url: baseURL,
    timeout: 12000,
    reuseExistingServer: false,
  },
});
