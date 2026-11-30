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

// ---------- favourite club ----------

const FAV_KEY = "favouriteClub";

function readFavourite(): number | null {
  try {
    const v = Number(localStorage.getItem(FAV_KEY));
    return Number.isInteger(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}

export const favourite = new Store<number | null>(readFavourite());

export function setFavourite(id: number | null) {
  favourite.set(id);
  try {
    if (id) localStorage.setItem(FAV_KEY, String(id));
    else localStorage.removeItem(FAV_KEY);
  } catch {}
}
