// Runs the e2e suite in Docker (compose.test.yaml), keeping the backend's cache of
// AWBB/VBL fixture responses between runs: the fixtures are read-only, so a warm cache
// gives the same answers, only faster.
//
// The cache volume is named after a hash of the fixtures, so re-recorded fixtures start
// from an empty cache. Cache keys change whenever a cached shape changes (AGENTS.md), so
// code changes do not need a cold cache. E2E_COLD=1 starts from an empty cache anyway;
// use it for the final full run before a handoff.
//
// Usage: npm run test:e2e   E2E_ARGS="e2e/belgium.spec.ts" npm run test:e2e   E2E_COLD=1 npm run test:e2e
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";

const PREFIX = "awbb-fan-test-cache-";

async function hashTree(hash, dir) {
  for (const entry of (await readdir(dir, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
    const path = `${dir}/${entry.name}`;
    hash.update(path);
    if (entry.isDirectory()) await hashTree(hash, path);
    else hash.update(await readFile(path));
  }
}

const hash = createHash("sha256");
await hashTree(hash, "fixtures");
hash.update(await readFile("scripts/fixture-server.mjs"));
hash.update(await readFile("scripts/fixture-key.mjs"));
const volume = PREFIX + hash.digest("hex").slice(0, 12);

const docker = (args, opts = {}) => spawnSync("docker", args, { stdio: "inherit", ...opts });
const quiet = (args) => spawnSync("docker", args, { encoding: "utf8" }).stdout ?? "";

// Caches of older fixtures are never used again.
const stale = quiet(["volume", "ls", "-q", "--filter", `name=${PREFIX}`]).split("\n").filter((v) => v && (v !== volume || process.env.E2E_COLD));
if (stale.length) quiet(["volume", "rm", "-f", ...stale]);
console.log(`e2e cache: ${volume}${stale.includes(volume) ? " (cold)" : ""}`);

const env = { ...process.env, E2E_CACHE: volume };
const compose = ["compose", "-f", "compose.test.yaml"];
const run = docker([...compose, "up", "--build", "--abort-on-container-exit", "--exit-code-from", "e2e"], { env });
// Not "down -v": that would also remove the cache volume.
docker([...compose, "down"], { env, stdio: "ignore" });
process.exit(run.status ?? 1);
