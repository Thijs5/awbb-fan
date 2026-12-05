import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";

// In development the PHP backend (docker compose service "app") serves the API.
const api = process.env.API_TARGET ?? "http://localhost:8080";
// Analytics stay off unless the build sets an endpoint (ADR 0012).
process.env.VITE_GOATCOUNTER_URL ??= "";

function offlineShell(): Plugin {
  let base: string;
  return {
    name: "awbb-offline-shell",
    apply: "build",
    configResolved(config) {
      base = config.base;
    },
    async writeBundle({ dir }, bundle) {
      const out = resolve(dir ?? "dist");
      const manifestPath = resolve(out, "manifest.webmanifest");
      const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
      manifest.id = base;
      await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
      const staticFiles = ["index.html", "manifest.webmanifest",
        "icon.svg", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png",
        "brand/awbb-standard.webp", "brand/awbb-standard-dark.webp",
        "brand/basketbal-vlaanderen.webp", "brand/basketbal-vlaanderen-dark.webp",
        "brand/github.webp", "brand/github-dark.webp"];
      const bundles = Object.keys(bundle).filter((file) => /\.(js|css|woff2)$/.test(file)).sort();
      const workerPath = resolve(out, "sw.js");
      const worker = await readFile(workerPath, "utf8");
      const files = await Promise.all(staticFiles.map((file) => readFile(resolve(out, file))));
      const hash = createHash("sha256").update(worker).update(JSON.stringify(bundles));
      for (const file of files) hash.update(file);
      const version = hash.digest("hex").slice(0, 16);
      const index = files[0].toString().replace('name="awbb-build" content="dev"', `name="awbb-build" content="${version}"`);
      await writeFile(resolve(out, "index.html"), index);
      const shell = {
        version,
        indexIntegrity: "sha256-" + createHash("sha256").update(index).digest("base64"),
        files: [...staticFiles, ...bundles],
      };
      await writeFile(workerPath, worker.replace("/* BUILD_SHELL */ null", JSON.stringify(shell)));
    },
  };
}

export default defineConfig({
  base: process.env.AWBB_BASE ?? "/",
  plugins: [offlineShell()],
  server: {
    proxy: {
      "/api": api,
      "/ics": api,
      "/img": api,
    },
  },
});
