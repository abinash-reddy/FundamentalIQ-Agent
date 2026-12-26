import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);
/** Runs against a production build. The key is blanked so tests can never spend Gemini quota. */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  // Each browser draws the 3D scene in software, so more workers than this starve each other on a laptop.
  workers: 6,
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
  webServer: { command: `npx next start -p ${PORT}`, url: `http://localhost:${PORT}/api/health`, reuseExistingServer: true, env: { GEMINI_API_KEY: "" }, timeout: 60_000 },
});
