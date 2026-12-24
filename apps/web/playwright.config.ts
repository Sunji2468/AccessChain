import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  fullyParallel: true,
  reporter: [["list"]],
  use: { baseURL: "http://127.0.0.1:5173", trace: "retain-on-failure" },
  webServer: [
    { command: "npm run dev", url: "http://127.0.0.1:5173/agent-console.html", reuseExistingServer: true, timeout: 60_000 },
    // An independently served demonstration peer, on another origin.
    { command: "node ../../vendor/agentify-website/scripts/serve_site.mjs ../../peer-site --host 127.0.0.1 --port 5180", url: "http://127.0.0.1:5180/agent-manifest.json", reuseExistingServer: true, timeout: 30_000 },
  ],
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
