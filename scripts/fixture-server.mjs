// Fake awbb.be used by the e2e tests. Serves the recorded fixtures.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fixtureKey } from "./fixture-key.mjs";

const PORT = Number(process.env.FIXTURE_PORT ?? 8790);
const NONCE = "e2enonce";
const HOST = process.env.FIXTURE_HOST ?? "127.0.0.1";
/** Upstream request counts per path, so tests can check caching. */
const stats = {};

createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  try {
    if (url.pathname === "/__health") {
      res.writeHead(204);
      return res.end();
    }
    if (url.pathname === "/__stats") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify(stats));
    }
    const label = url.pathname === "/wp-json/bpleagues/v1/proxy" ? url.searchParams.get("_path") + "?" + [...url.searchParams].filter(([k]) => k !== "_path").map(([k, v]) => `${k}=${v}`).join("&") : url.pathname;
    stats[label] = (stats[label] ?? 0) + 1;
    if (url.pathname === "/competitions-awbb/") {
      res.writeHead(200, { "Content-Type": "text/html" });
      return res.end(`<script>var bplVars = {"rest_nonce":"${NONCE}"};</script>`);
    }
    if (url.pathname === "/wp-json/bpleagues/v1/proxy") {
      if (req.headers["x-wp-nonce"] !== NONCE) {
        res.writeHead(401, { "Content-Type": "application/json" });
        return res.end('{"code":"rest_forbidden"}');
      }
      const params = Object.fromEntries(url.searchParams);
      const body = await readFile("fixtures/" + fixtureKey(params._path, params)).catch(() => null);
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(body ?? '{"elements":[],"total":0}');
    }
    if (url.pathname.startsWith("/img/")) {
      const rel = url.pathname.slice(5).replace(/\//g, "__");
      const body = await readFile("fixtures/img/" + rel);
      const ext = rel.split(".").pop().toLowerCase();
      res.writeHead(200, { "Content-Type": ext === "png" ? "image/png" : ext === "svg" ? "image/svg+xml" : "image/jpeg" });
      return res.end(body);
    }
  } catch {}
  res.writeHead(404);
  res.end();
}).listen(PORT, HOST, () => console.log(`fixture server on ${HOST}:${PORT}`));
