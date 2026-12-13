import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright configuration for Wolfpack Auto E2E tests.
 *
 * Starts the Next.js dev server automatically, runs tests in three
 * browser engines, and captures screenshots on failure for debugging.
 */
/* Claude Code command sandbox only (SANDBOX_RUNTIME=1). Chromium there runs as a
   single process, which holds one browser context, so tests reuse a context
   (which needs video off); remote hosts go through the sandbox proxy and local
   servers bypass it. Empty elsewhere, so CI and normal local runs are unchanged. */
if (process.env.SANDBOX_RUNTIME === "1") process.env.PW_TEST_REUSE_CONTEXT = "1";
const SANDBOX_USE = process.env.SANDBOX_RUNTIME === "1"
  ? {
      launchOptions: { args: ["--single-process", "--no-zygote", "--disable-gpu"] },
      video: "off" as const,
      ...(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1,[::1]" } } : {}),
    }
  : {};

export default defineConfig({
  testDir: "./tests",
  // Only run e2e, pages, and top-level specs by default.
  // Canary, load, shadow, shadow-hardening, rls, api, and components
  // are special-purpose suites run via their own configs/scripts.
  testMatch: ["e2e/**/*.spec.ts", "pages/**/*.spec.ts", "*.spec.ts"],
  testIgnore: [
    "**/canary/**",
    "**/load/**",
    "**/shadow/**",
    "**/shadow-hardening/**",
  ],
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? "github" : "list",

  // Per-test timeout: 15s is plenty for API and page tests
  timeout: 15_000,
  // Kill the entire suite if it exceeds 15 minutes (2800+ tests, prevents infinite hangs)
  globalTimeout: 900_000,

  expect: {
    timeout: 5_000,
  },

  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    // Disable video locally — saves CPU and prevents hangs on cleanup
    video: process.env.CI ? "retain-on-failure" : "off",
    ...SANDBOX_USE,
  },

  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"] },
    },
    {
      name: "webkit",
      use: { ...devices["iPhone 13"] },
    },
  ],

  webServer: {
    command: "DATABASE_URL= npm run build && DATABASE_URL= npm run start",
    url: "http://localhost:3000/inventory",
    reuseExistingServer: true,
    // Production build + start takes longer, but serves pages 5-10x faster
    timeout: 120_000,
  },
});
