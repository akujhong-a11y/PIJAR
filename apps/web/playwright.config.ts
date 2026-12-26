import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  workers: 2,
  timeout: 60_000,
  use: {
    baseURL: process.env.PIJAR_WEB_TEST_URL ?? "http://127.0.0.1:3100",
    channel: process.env.PIJAR_BROWSER_CHANNEL ?? "chrome",
    reducedMotion: "reduce",
  },
});
