// The production build injects the shell files and their version.
const SHELL = /* BUILD_SHELL */ null;
const BASE = new URL(self.registration.scope).pathname;
const PREFIX = `awbb-fan:${BASE}`;
const SHELL_PREFIX = `${PREFIX}shell-`;
const SHELL_CACHE = SHELL_PREFIX + SHELL?.version;
const API_CACHE = `${PREFIX}api-v1`;
const INDEX = BASE + "index.html";
const SHELL_PATHS = new Set(SHELL?.files.map((file) => BASE + file));
const LOGOS = BASE + "logos/";
const CACHE = BASE === "/" ? "logos" : `awbb-fan:${BASE}logos`;
const META = `${CACHE}-meta`;

self.addEventListener("install", (event) => event.waitUntil(installShell()));
self.addEventListener("activate", (event) => event.waitUntil(activateShell()));

async function installShell() {
  const cache = await caches.open(SHELL_CACHE);
  const requests = [...SHELL_PATHS].map((path) => new Request(path, {
    cache: path === INDEX ? "reload" : "no-cache",
    integrity: path === INDEX ? SHELL.indexIntegrity : "",
  }));
  await cache.addAll(requests);
  await self.skipWaiting();
}

async function activateShell() {
  await Promise.all((await caches.keys())
    .filter((name) => name.startsWith(SHELL_PREFIX) && name !== SHELL_CACHE)
    .map((name) => caches.delete(name)));
  await self.clients.claim();
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin || !url.pathname.startsWith(BASE)) return;
  const path = url.pathname.slice(BASE.length);
  if (request.mode === "navigate" && !/^(?:api|ics|img|social|logos|assets|server|data)(?:\/|$)/.test(path) && !path.includes(".")) {
    event.respondWith(shellResponse(INDEX, request));
    return;
  }
  if (SHELL_PATHS.has(url.pathname)) {
    event.respondWith(shellResponse(url.pathname, request));
    return;
  }
  if (!/^logos\/\d+\.webp$/.test(path)) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(url.pathname);
      if (hit) return hit;
      const res = await fetch(request);
      if (res.ok) await cache.put(url.pathname, res.clone()).catch(() => {});
      return res;
    }),
  );
});

async function shellResponse(path, request) {
  return (await caches.match(path, { cacheName: SHELL_CACHE })) ?? fetch(request);
}

self.addEventListener("message", (event) => {
  if (event.data?.type === "shell-version") event.source?.postMessage({ type: "shell-version", version: SHELL.version });
  if (event.data?.type === "precache-logos") event.waitUntil(precache(event.data.priority ?? []));
});

let running = false;

async function precache(priority) {
  if (running) return;
  running = true;
  try {
    const manifest = await (await fetch(LOGOS + "manifest.json", { cache: "no-cache" })).json();
    const meta = await caches.open(META);
    const known = await meta.match("version");
    if (!known || (await known.text()) !== manifest.version) {
      // New weekly logo build: start over so changed logos are picked up.
      await caches.delete(CACHE);
      await meta.put("version", new Response(manifest.version));
    }
    const cache = await caches.open(CACHE);
    const available = new Set(manifest.ids);
    const ids = new Set(priority);
    for (const id of priority) {
      const club = await caches.match(BASE + `api/clubs/${id}`, { cacheName: API_CACHE });
      if (!club) continue;
      const { games } = await club.json();
      for (const { home, away } of games) {
        ids.add(home.clubId);
        ids.add(away.clubId);
      }
    }
    const ordered = [...new Set([...Array.from(ids).filter((id) => available.has(id)), ...manifest.ids])];
    const cachedKeys = new Set((await cache.keys()).map((r) => new URL(r.url).pathname));
    const todo = ordered.map((id) => `${LOGOS}${id}.webp`).filter((p) => !cachedKeys.has(p));

    for (let i = 0; i < todo.length; i += 6) {
      await Promise.all(
        todo.slice(i, i + 6).map(async (p) => {
          try {
            const res = await fetch(p);
            if (res.ok) await cache.put(p, res);
          } catch {}
        }),
      );
      await new Promise((r) => setTimeout(r, 150)); // stay out of the way of real requests
    }
  } catch {
    // Background logo downloads can wait for the next visit.
  } finally {
    running = false;
  }
}
