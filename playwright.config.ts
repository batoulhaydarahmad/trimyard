import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e", timeout: 180_000, fullyParallel: false, workers: 1, reporter: "list",
  use: { baseURL: "http://localhost:3100", viewport: { width: 1440, height: 900 }, launchOptions: { args: ["--autoplay-policy=no-user-gesture-required"] } },
  webServer: { command: "npx next start -p 3100", url: "http://localhost:3100", reuseExistingServer: true },
});
