import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e/requisition-ui", testMatch: "*.spec.ts", workers: 1, retries: 0,
  timeout: 45000, outputDir: "test-results/requisition-offline",
  reporter: [["list"], ["html", { outputFolder: "playwright-report/requisition-offline", open: "never" }]],
  use: { baseURL: "http://127.0.0.1:3197", channel: "msedge", screenshot: "only-on-failure", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
    { name: "tablet", use: { viewport: { width: 768, height: 1024 } } },
    { name: "mobile", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: { command: "node node_modules/vite/bin/vite.js --config e2e/requisition-ui/vite.config.ts", url: "http://127.0.0.1:3197", reuseExistingServer: false },
});
