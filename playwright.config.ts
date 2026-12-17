import { defineConfig, devices } from "@playwright/test";

const PORT = 3219;

// The spec's cases run with the browser in each of these zones. The app is tested as built
// (`npm run build` first): e2e/serve.mjs serves the static export at /until/, as SiteGround does.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}/until/`,
    trace: "retain-on-failure",
  },
  projects: ["Europe/London", "America/Chicago", "Australia/Sydney"].map((timezoneId) => ({
    name: timezoneId,
    use: { ...devices["Desktop Chrome"], timezoneId, locale: "en-GB" },
  })),
  webServer: {
    command: `node e2e/serve.mjs ${PORT}`,
    url: `http://localhost:${PORT}/until/`,
    reuseExistingServer: !process.env.CI,
  },
});
