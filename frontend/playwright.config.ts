import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  timeout: 30_000,
  use: {
    baseURL: "http://127.0.0.1:14173",
    headless: true,
    channel: "msedge",
  },
  webServer: {
    command: "npx vite preview --host 127.0.0.1 --port 14173",
    url: "http://127.0.0.1:14173",
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
