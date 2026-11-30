import { defineConfig, devices } from "@playwright/test";

const PORT = 3300;

/**
 * E2E runs against `next dev` on :3300 with a throwaway in-memory PGlite DB (fresh seed each run),
 * the mock Razorpay gateway, rate limits off, and its own build dir so it can run next to a
 * developer's `next dev` (Next 16 locks `.next/dev`).
 */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "off",
    viewport: { width: 390, height: 844 },
    navigationTimeout: 60_000,
    actionTimeout: 20_000,
  },
  projects: [
    // Mobile first: ~90% of bookers are on phones.
    { name: "mobile-chromium", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } } },
    // API-level payment specs are viewport-independent: run them once (mobile).
    { name: "desktop-chromium", testIgnore: /payments\.spec\.ts/, use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: `npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}/api/health`,
    timeout: 180_000,
    reuseExistingServer: false,
    stdout: "ignore",
    stderr: "pipe",
    env: {
      PGLITE_DIR: "memory://e2e",
      DISABLE_RATE_LIMIT: "1",
      HOLD_MINUTES: "15",
      NEXT_DIST_DIR: ".next-e2e",
    },
  },
});
