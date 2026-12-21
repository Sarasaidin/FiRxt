import { defineConfig } from "@playwright/test";
export default defineConfig({ testDir:"./e2e/gnosis-preview",testMatch:"*.spec.ts",workers:1,retries:0,timeout:180000,
  outputDir:"test-results/phase9b/browser",reporter:[["list"],["html",{outputFolder:"playwright-report/gnosis-preview",open:"never"}]],
  use:{baseURL:"http://127.0.0.1:3198",channel:"msedge",viewport:{width:1440,height:1000},screenshot:"only-on-failure",trace:"retain-on-failure"},
  webServer:{command:"node node_modules/vite/bin/vite.js --config e2e/gnosis-preview/vite.config.ts",url:"http://127.0.0.1:3198",reuseExistingServer:false},
});
