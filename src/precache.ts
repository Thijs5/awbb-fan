// Registers the service worker and asks it to preload all club logos in the
// background once the page is idle. Skipped on Data Saver / very slow networks.

import { favourite } from "./store";

interface NetworkInformation {
  saveData?: boolean;
  effectiveType?: string;
}

export function startLogoPrecache() {
  if (!("serviceWorker" in navigator) || import.meta.env.DEV) return;

  window.addEventListener("load", async () => {
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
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

/** Clubs relevant to the user first: the favourite and everyone it plays. */
async function priorityIds(): Promise<number[]> {
  const fav = favourite.get();
  if (!fav) return [];
  try {
    const res = await fetch(`/api/clubs/${fav}`);
    const { games } = (await res.json()) as { games: { home: { clubId: number | null }; away: { clubId: number | null } }[] };
    const ids = new Set<number>([fav]);
    for (const g of games) for (const s of [g.home, g.away]) if (s.clubId) ids.add(s.clubId);
    return [...ids];
  } catch {
    return [fav];
  }
}
