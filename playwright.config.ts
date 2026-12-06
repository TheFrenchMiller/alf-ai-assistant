import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL: "http://localhost:1425",
    channel: process.env.PW_CHANNEL || "msedge",
    headless: true,
    viewport: { width: 1400, height: 900 },
    trace: "on-first-retry",
  },
  webServer: [
    {
      command: "npx tsx server/index.ts",
      url: "http://localhost:3098/status",
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        ...process.env,
        ALF_PORT: "3098",
        ALF_ENV_PATH: "Z:/nonexistent/.env",
        ALF_MCP_CONFIG_PATH: "Z:/nonexistent/mcp.config.json",
        ALF_CLIENTS_ROOT: "Z:/nonexistent/clients",
        ALF_DISABLE_STARTUP_RADAR: "true",
        GEMINI_API_KEY: "",
      },
    },
    {
      command: "npx vite --port 1425 --strictPort",
      url: "http://localhost:1425",
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        ...process.env,
        VITE_API_BASE: "http://localhost:3098",
      },
    },
  ],
});
