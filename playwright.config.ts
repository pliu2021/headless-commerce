import { defineConfig } from "@playwright/test";
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
export default defineConfig({
  testDir: "./tests",
  fullyParallel:false,
  workers:1,
  timeout:120_000,
  expect:{timeout:20_000},
  retries:0,
  reporter:[["list"],["json",{outputFile:"test-results/results.json"}],["html",{open:"never"}]],
  use:{
    baseURL:process.env.DEMO_BASE_URL||"http://127.0.0.1:3000",
    browserName:"chromium",
    viewport:{width:1440,height:1000},
    trace:"retain-on-failure",
    screenshot:"only-on-failure",
    launchOptions:executablePath?{executablePath,args:["--no-sandbox","--disable-dev-shm-usage"]}:{}
  },
});
