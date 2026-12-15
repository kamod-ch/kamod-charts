import { defineConfig, devices } from "@playwright/test";

const port = 4174;
const basePath = "/kamod-charts/";

export default defineConfig({
  testDir: "e2e",
  testMatch: "docs-gallery.spec.ts",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `VITE_BASE_PATH=${basePath} pnpm --filter @kamod-ch/charts-docs build && VITE_BASE_PATH=${basePath} pnpm --filter @kamod-ch/charts-docs exec preactpress preview --port ${port} --host 127.0.0.1 --base ${basePath}`,
    url: `http://127.0.0.1:${port}${basePath}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
