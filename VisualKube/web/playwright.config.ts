import { defineConfig, devices } from "@playwright/test";

/**
 * E2E against the real stack: Express API (:8704, AUTH_DEV_LOGIN=true) + Next production server (:8703).
 * Existing servers are reused; otherwise they are started here (the web server builds first).
 * Data created by tests uses dev-login accounts "e2e-*@visualkube.test" and is removed in global teardown.
 */
export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results/artifacts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  globalTeardown: "./e2e/global-teardown.ts",
  use: {
    baseURL: "http://localhost:8703",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    locale: "ko-KR",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], permissions: ["clipboard-read", "clipboard-write"] },
    },
  ],
  webServer: [
    {
      command: "npm --prefix ../server run start:e2e",
      url: "http://localhost:8704/api/health",
      reuseExistingServer: true,
      timeout: 60_000,
      env: { AUTH_DEV_LOGIN: "true", RATE_LIMIT_DISABLED: "true", LOG_LEVEL: "warn" },
    },
    {
      command: "npm run build && npm run start",
      url: "http://localhost:8703",
      reuseExistingServer: true,
      timeout: 300_000,
    },
  ],
});
