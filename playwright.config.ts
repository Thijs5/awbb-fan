import { defineConfig, devices } from "@playwright/test";

const PORT = 4173;

export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  fullyParallel: true,
  reporter: [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    locale: "fr-BE",
    timezoneId: "Europe/Brussels",
    // The background logo precache keeps the network busy; only the SW test enables it.
    serviceWorkers: "block",
  },
  projects: [
    {
      name: "phone",
      use: {
        ...devices["Pixel 7"],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
      },
    },
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 860 } },
    },
  ],
  webServer: [
    {
      command: "node scripts/fixture-server.mjs",
      url: "http://127.0.0.1:8790/competitions-awbb/",
      reuseExistingServer: !process.env.CI,
    },
    {
      // Production build of the worker + app, with upstream pointed at the fixture server.
      command: `CLOUDFLARE_ENV=e2e npx vite build && npx vite preview --host 127.0.0.1 --port ${PORT} --strictPort`,
      url: `http://127.0.0.1:${PORT}/`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
