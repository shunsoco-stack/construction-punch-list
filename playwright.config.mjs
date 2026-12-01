import { defineConfig } from "@playwright/test";

const url = "http://127.0.0.1:3210";

export default defineConfig({
  testDir: "./tests/e2e",
  workers: 1,
  reporter: "list",
  outputDir: ".next/playwright-results",
  preserveOutput: "never",
  use: {
    baseURL: url,
    browserName: "chromium",
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: "ja-JP",
    timezoneId: "Asia/Tokyo",
    serviceWorkers: "block",
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    },
  },
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3210",
    url,
    reuseExistingServer: process.env.PLAYWRIGHT_REUSE_SERVER === "1",
    env: { NEXT_TELEMETRY_DISABLED: "1" },
  },
});
