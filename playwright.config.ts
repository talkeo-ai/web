import { defineConfig, devices } from "@playwright/test";

// `reuseExistingServer` will happily adopt whatever is already on the port,
// including a `next dev` left running — which serves different code than the
// production build these tests exist to check. Set `E2E_PORT` to run beside it.
const PORT = Number(process.env.E2E_PORT ?? 3000);
const baseURL = `http://localhost:${PORT}`;
// A second copy of the same build, pointed at a stand-in for the measurement
// service that a test can make slow or fail (`tests/e2e/fake-core.mjs`).
const SERVICE_PORT = PORT + 1;
const FAKE_CORE_PORT = PORT + 2;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL, trace: "on-first-retry" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] }, testIgnore: /\.service\.spec\.ts/ },
    {
      name: "service",
      use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${SERVICE_PORT}` },
      testMatch: /\.service\.spec\.ts/,
      // They steer one stand-in that holds one run.
      fullyParallel: false,
      workers: 1,
    },
  ],
  webServer: [
    {
      // Runs against a production build on purpose: the caching behaviour this
      // project depends on only exists there.
      command: `npm run build && npm run start -- --port ${PORT}`,
      url: baseURL,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
    {
      command: "node tests/e2e/fake-core.mjs",
      url: `http://localhost:${FAKE_CORE_PORT}/health`,
      env: { FAKE_CORE_PORT: String(FAKE_CORE_PORT) },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `npm run start -- --port ${SERVICE_PORT}`,
      url: `http://localhost:${SERVICE_PORT}`,
      env: { CORE_URL: `http://localhost:${FAKE_CORE_PORT}` },
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
});
