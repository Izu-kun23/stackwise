import { defineConfig } from "@playwright/test";

/**
 * Builds the site and starts it with an API and database of its own, so your data is never touched.
 * Set PW_CHANNEL=chrome to use an installed Chrome instead of downloading a browser.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  workers: 3,
  fullyParallel: true,
  reporter: "list",
  use: { baseURL: "http://localhost:3110", channel: process.env.PW_CHANNEL || undefined, screenshot: "only-on-failure" },
  webServer: [
    { command: "pnpm --filter @stackwise/api exec tsx test/serve-e2e.ts", url: "http://127.0.0.1:4010/api/v1/health", timeout: 60_000 },
    { command: "node node_modules/next/dist/bin/next build && node node_modules/next/dist/bin/next start -p 3110", url: "http://localhost:3110/new", timeout: 180_000, env: { API_URL: "http://127.0.0.1:4010", NEXT_DIST_DIR: ".next-e2e" } },
  ],
});
