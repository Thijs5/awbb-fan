// Registers the service worker and asks it to preload all club logos in the
// background once the page is idle. Skipped on Data Saver / very slow networks.

import { favourites } from "./store";
import { api } from "./data";
import { appPath } from "./paths";

interface NetworkInformation {
  saveData?: boolean;
  effectiveType?: string;
}

export function startLogoPrecache() {
  if (!("serviceWorker" in navigator) || import.meta.env.DEV) return;

  window.addEventListener("load", async () => {
    try {
      const reg = await navigator.serviceWorker.register(appPath("/sw.js"));
      const conn = (navigator as Navigator & { connection?: NetworkInformation }).connection;
      if (conn?.saveData || /(^|-)2g$/.test(conn?.effectiveType ?? "")) return;

      const idle = (cb: () => void) =>
        "requestIdleCallback" in window ? requestIdleCallback(cb, { timeout: 8000 }) : setTimeout(cb, 3000);

      idle(async () => {
        const sw = reg.active ?? (await navigator.serviceWorker.ready).active;
        sw?.postMessage({ type: "precache-logos", priority: await priorityIds() });
      });
    } catch {
      // Service workers are an enhancement; ignore failures.
    }
  });
}

/** Clubs relevant to the user first: the favourites and everyone they play. */
async function priorityIds(): Promise<number[]> {
  const ids = new Set<number>(favourites.get());
  for (const fav of favourites.get()) {
    try {
      const res = await fetch(api.club(fav)); // usually already in the HTTP cache
      const { games } = (await res.json()) as { games: { home: { clubId: number | null }; away: { clubId: number | null } }[] };
      for (const g of games) for (const s of [g.home, g.away]) if (s.clubId) ids.add(s.clubId);
    } catch {}
  }
  return [...ids];
}
