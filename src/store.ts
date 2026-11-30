// Minimal app state: tiny observable stores and a Lit controller that
// re-renders a host element whenever one of its stores changes.

import type { ReactiveController, ReactiveControllerHost } from "lit";
import { type Key, type Lang, detectLang, translate } from "./i18n";

export class Store<T> {
  private listeners = new Set<() => void>();
  constructor(private value: T) {}
  get(): T {
    return this.value;
  }
  set(v: T) {
    if (Object.is(v, this.value)) return;
    this.value = v;
    this.notify();
  }
  notify() {
    this.listeners.forEach((l) => l());
  }
  subscribe(l: () => void): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
}

/** Re-renders `host` when any of the given stores change. */
export class Watch implements ReactiveController {
  private off: (() => void)[] = [];
  constructor(
    private host: ReactiveControllerHost,
    private stores: Store<unknown>[],
  ) {
    host.addController(this);
  }
  hostConnected() {
    this.off = this.stores.map((s) => s.subscribe(() => this.host.requestUpdate()));
  }
  hostDisconnected() {
    this.off.forEach((f) => f());
    this.off = [];
  }
}

// ---------- language ----------

export const lang = new Store<Lang>(detectLang());
document.documentElement.lang = lang.get();

export function setLang(l: Lang) {
  lang.set(l);
  document.documentElement.lang = l;
  try {
    localStorage.setItem("lang", l);
  } catch {}
}

export const t = (key: Key, vars?: Record<string, string>) => translate(lang.get(), key, vars);

// ---------- favourite clubs ----------

const FAV_KEY = "favouriteClubs";
const OLD_FAV_KEY = "favouriteClub"; // single favourite, before multiple were possible

function readFavourites(): number[] {
  try {
    const raw = localStorage.getItem(FAV_KEY);
    if (raw) {
      const ids = JSON.parse(raw);
      return Array.isArray(ids) ? ids.filter((x) => Number.isInteger(x) && x > 0) : [];
    }
    const old = Number(localStorage.getItem(OLD_FAV_KEY));
    if (Number.isInteger(old) && old > 0) {
      localStorage.setItem(FAV_KEY, JSON.stringify([old]));
      localStorage.removeItem(OLD_FAV_KEY);
      return [old];
    }
  } catch {}
  return [];
}

/** Favourite clubs, in the order they were added. */
export const favourites = new Store<number[]>(readFavourites());

export const isFavourite = (id: number) => favourites.get().includes(id);

export function toggleFavourite(id: number) {
  const next = isFavourite(id) ? favourites.get().filter((x) => x !== id) : [...favourites.get(), id];
  favourites.set(next);
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify(next));
  } catch {}
}
