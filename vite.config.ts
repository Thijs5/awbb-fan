import { defineConfig } from "vite";

// In development the PHP backend (docker compose service "app") serves the API.
const api = process.env.API_TARGET ?? "http://localhost:8080";

export default defineConfig({
  base: process.env.AWBB_BASE ?? "/",
  server: {
    proxy: {
      "/api": api,
      "/ics": api,
      "/img": api,
    },
  },
});
