import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";

const url = process.env.E2E_URL ?? "http://localhost:3100";

/** Every test talks to the real testnet, so allow for slow confirmations. */
export default defineConfig({
  testDir: "e2e",
  // Outside the project: cloud-synced folders move files while tests write them.
  outputDir: join(tmpdir(), "showup-e2e"),
  timeout: 240_000,
  expect: { timeout: 90_000 },
  fullyParallel: true,
  workers: 4,
  reporter: "list",
  use: { baseURL: url, trace: "retain-on-failure", locale: "en-GB", timezoneId: "Europe/Berlin" },
  projects: [
    // As tall as an iPhone 14 leaves a page once Safari has drawn its bars.
    { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 664 } } },
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 860 } } },
  ],
  webServer: process.env.E2E_URL
    ? undefined
    : { command: "pnpm build && pnpm start -p 3100", url, timeout: 180_000, reuseExistingServer: true },
});
