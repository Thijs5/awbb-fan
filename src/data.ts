import type { Id } from "../shared/types";
import type { ReactiveController, ReactiveControllerHost } from "lit";
import { appPath } from "./paths";

// Shared with the service worker for prioritising logos from saved club data.
const API_CACHE = `awbb-fan:${import.meta.env.BASE_URL}api-v1`;
const inFlight = new Map<string, Promise<Ready<unknown>>>();
const fresh = new Map<string, { value: Ready<unknown>; expiresAt: number }>();

type Ready<T> = { state: "ready"; data: T; updatedAt?: number; stale?: boolean };

async function openCache() {
  if (import.meta.env.DEV || !("caches" in globalThis)) return;
  return caches.open(API_CACHE).catch(() => undefined);
}

async function readData<T>(response: Response): Promise<Ready<T>> {
  const data = (await response.json()) as T;
  const date = Date.parse(response.headers.get("Date") ?? "");
  return { state: "ready", data, updatedAt: Number.isFinite(date) ? date : undefined };
}

async function readSaved<T>(cache: Cache | undefined, url: string) {
  try {
    const saved = await cache?.match(url);
    if (saved) return await readData<T>(saved);
  } catch {
    // An evicted or unreadable copy can be fetched again.
  }
}

function refresh<T>(url: string, cache: Cache | undefined, hasSaved: boolean): Promise<Ready<T>> {
  const running = inFlight.get(url);
  if (running) return running as Promise<Ready<T>>;

  const pending = (async () => {
    const response = await fetch(url, hasSaved ? { signal: AbortSignal.timeout(5000) } : {});
    if (response.status === 404) await cache?.delete(url).catch(() => {});
    if (!response.ok) throw new Error(String(response.status));
    const copy = cache && response.headers.get("Content-Type")?.startsWith("application/json")
      ? response.clone()
      : undefined;
    const value = await readData<T>(response);
    if (copy) await cache?.put(url, copy).catch(() => {});
    // Reuse a still-fresh response across client-side route changes.
    const maxAge = Number(response.headers.get("Cache-Control")?.match(/\bmax-age=(\d+)/)?.[1] ?? 0);
    if (maxAge) {
      const now = Date.now();
      fresh.set(url, { value, expiresAt: Math.min(now, value.updatedAt ?? now) + maxAge * 1000 });
    } else {
      fresh.delete(url);
    }
    return value;
  })().catch((error) => {
    fresh.delete(url);
    throw error;
  }).finally(() => inFlight.delete(url));

  inFlight.set(url, pending);
  return pending;
}

export type Loadable<T> =
  | { state: "loading" }
  | { state: "error"; notFound: boolean; retry: () => void }
  | Ready<T>;

/** Shows saved JSON immediately, then refreshes it without replacing the view with a spinner. */
export class Data<T> implements ReactiveController {
  value: Loadable<T> = { state: "loading" };
  private url: string | null = null;
  private request = 0;

  constructor(private host: ReactiveControllerHost) {
    host.addController(this);
  }

  hostConnected() {
    window.addEventListener("online", this.connectionChanged);
    window.addEventListener("offline", this.connectionChanged);
  }

  hostDisconnected() {
    window.removeEventListener("online", this.connectionChanged);
    window.removeEventListener("offline", this.connectionChanged);
  }

  private connectionChanged = () => {
    if (navigator.onLine && this.url && this.value.state !== "loading") {
      if (this.value.state === "ready" || !this.value.notFound) void this.fetch(this.url, true);
    }
    this.host.requestUpdate();
  };

  use(url: string): Loadable<T> {
    if (url !== this.url) {
      this.url = url;
      this.value = { state: "loading" };
      void this.fetch(url);
    }
    return this.value;
  }

  private async fetch(url: string, reconnecting = false) {
    const request = ++this.request;
    const show = (value: Loadable<T>) => {
      if (request !== this.request) return;
      this.value = value;
      this.host.requestUpdate();
    };
    const previous = fresh.get(url);
    if (!reconnecting && previous && previous.expiresAt > Date.now()) {
      show(previous.value as Ready<T>);
      return;
    }
    const cache = await openCache();
    const saved = await readSaved<T>(cache, url) ??
      (reconnecting && this.value.state === "ready" ? this.value : undefined);
    if (request !== this.request) return;
    if (saved) {
      show(saved);
      if (!navigator.onLine) return;
    }
    try {
      show(await refresh<T>(url, cache, !!saved));
    } catch (error) {
      const notFound = error instanceof Error && error.message === "404";
      if (saved && !notFound) {
        show({ ...saved, stale: true });
        return;
      }
      show({ state: "error", notFound, retry: () => {
        this.value = { state: "loading" };
        this.host.requestUpdate();
        void this.fetch(url);
      } });
    }
  }
}

export const api = {
  meta: appPath("/api/meta"),
  clubs: appPath("/api/clubs"),
  club: (id: Id) => appPath(`/api/clubs/${id}`),
  team: (id: Id) => appPath(`/api/teams/${id}`),
  seriesList: appPath("/api/series"),
  series: (id: Id) => appPath(`/api/series/${id}`),
  seriesForm: (id: Id) => appPath(`/api/series/${id}/form`),
};
