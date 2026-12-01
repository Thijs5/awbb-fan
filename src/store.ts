// Minimal app state: tiny observable stores and a Lit controller that
// re-renders a host element whenever one of its stores changes.

import type { ReactiveController, ReactiveControllerHost } from "lit";
import { type Key, type Lang, detectLang, translate } from "./i18n";
import { storageKey } from "./paths";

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
    localStorage.setItem(storageKey("lang"), l);
  } catch {}
}

export const t = (key: Key, vars?: Record<string, string>) => translate(lang.get(), key, vars);

// ---------- favourite clubs ----------

const FAV_KEY = storageKey("favouriteClubs");
const OLD_FAV_KEY = storageKey("favouriteClub"); // single favourite, before multiple were possible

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

// ---------- favourite teams ----------

const TEAM_FAV_KEY = storageKey("favouriteTeams");

export interface FavouriteTeam {
  seasonId: number;
  teamId: number;
  clubId: number | null;
  label: string;
}

export const favouriteTeamKey = (team: FavouriteTeam) => `${team.seasonId}-${team.teamId}`;

function isFavouriteTeamEntry(value: unknown): value is FavouriteTeam {
  if (typeof value !== "object" || value === null) return false;
  const { seasonId, teamId, clubId, label } = value as Partial<FavouriteTeam>;
  const isId = (id: unknown) => typeof id === "number" && Number.isSafeInteger(id) && id > 0;
  return isId(seasonId) && isId(teamId) && (clubId === null || isId(clubId)) && typeof label === "string" && label.trim() !== "";
}

function readFavouriteTeams(): FavouriteTeam[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(TEAM_FAV_KEY) ?? "[]");
    if (Array.isArray(stored)) {
      return [...new Map(stored.filter(isFavouriteTeamEntry).map((team) => [favouriteTeamKey(team), team])).values()];
    }
  } catch {}
  return [];
}

export const favouriteTeams = new Store<FavouriteTeam[]>(readFavouriteTeams());

export const isTeamFavourite = (team: FavouriteTeam) =>
  favouriteTeams.get().some((saved) => favouriteTeamKey(saved) === favouriteTeamKey(team));

export function toggleTeamFavourite(team: FavouriteTeam) {
  const next = isTeamFavourite(team)
    ? favouriteTeams.get().filter((saved) => favouriteTeamKey(saved) !== favouriteTeamKey(team))
    : [...favouriteTeams.get(), team];
  favouriteTeams.set(next);
  try {
    localStorage.setItem(TEAM_FAV_KEY, JSON.stringify(next));
  } catch {}
}
