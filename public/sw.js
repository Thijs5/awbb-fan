// awbb-fan service worker: cache-first for club logos, background precache.
const BASE = new URL(self.registration.scope).pathname;
const LOGOS = BASE + "logos/";
const CACHE = BASE === "/" ? "logos" : `awbb-fan:${BASE}logos`;
const META = `${CACHE}-meta`;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== location.origin || !url.pathname.startsWith(LOGOS) || !/^\d+\.webp$/.test(url.pathname.slice(LOGOS.length))) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(url.pathname);
      if (hit) return hit;
      const res = await fetch(event.request);
      if (res.ok) cache.put(url.pathname, res.clone());
      return res;
    }),
  );
});

self.addEventListener("message", (event) => {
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
    const ordered = [...new Set([...priority.filter((id) => available.has(id)), ...manifest.ids])];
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
  } finally {
    running = false;
  }
}
