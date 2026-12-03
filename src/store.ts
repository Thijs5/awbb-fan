// Minimal app state: tiny observable stores and a Lit controller that
// re-renders a host element whenever one of its stores changes.

import type { ReactiveController, ReactiveControllerHost } from "lit";
import { type Key, type Lang, detectLang, translate } from "./i18n";
import { storageKey } from "./paths";
import { parseId } from "../shared/games";
import type { Id } from "../shared/types";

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

// ---------- favourite settings ----------

const SETTINGS_KEY = storageKey("favouriteSettings");
export const MAX_ALIAS_LENGTH = 100;

export interface FavouriteSettings {
  alias: string;
  includeGames: boolean;
}

export const defaultFavouriteSettings: Readonly<FavouriteSettings> = { alias: "", includeGames: true };
export const clubSettingsKey = (id: Id) => `club-${id}`;
export const teamSettingsKey = (team: Pick<FavouriteTeam, "seasonId" | "teamId">) => `team-${favouriteTeamKey(team)}`;

function readFavouriteSettings() {
  const settings = new Map<string, FavouriteSettings>();
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}");
    if (stored && typeof stored === "object") {
      for (const [key, value] of Object.entries(stored)) {
        if (typeof value?.alias === "string" && typeof value.includeGames === "boolean") {
          settings.set(key, {
            alias: value.alias.trim().slice(0, MAX_ALIAS_LENGTH),
            includeGames: value.includeGames,
          });
        }
      }
    }
  } catch {}
  return settings;
}

export const favouriteSettings = new Store(readFavouriteSettings());

export const settingsFor = (key: string) => favouriteSettings.get().get(key) ?? defaultFavouriteSettings;

function saveSettings(next: Map<string, FavouriteSettings>) {
  favouriteSettings.set(next);
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(Object.fromEntries(next)));
  } catch {}
}

export function updateFavouriteSettings(key: string, { alias, includeGames }: FavouriteSettings) {
  alias = alias.trim().slice(0, MAX_ALIAS_LENGTH);
  const next = new Map(favouriteSettings.get());
  if (!alias && includeGames) {
    if (!next.delete(key)) return;
  } else {
    next.set(key, { alias, includeGames });
  }
  saveSettings(next);
}

// ---------- favourite clubs ----------

const FAV_KEY = storageKey("favouriteClubs");
const OLD_FAV_KEY = storageKey("favouriteClub"); // single favourite, before multiple were possible

/** A stored id: a positive AWBB number or a VBL GUID. */
const isStoredId = (id: unknown): id is Id =>
  (typeof id === "number" && Number.isSafeInteger(id) && id > 0) || (typeof id === "string" && parseId(id) === id);

function readFavourites(): Id[] {
  try {
    const raw = localStorage.getItem(FAV_KEY);
    if (raw) {
      const ids = JSON.parse(raw);
      return Array.isArray(ids) ? ids.filter(isStoredId) : [];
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
export const favourites = new Store<Id[]>(readFavourites());

export const isFavourite = (id: Id) => favourites.get().includes(id);

function saveFavourites(next: Id[]) {
  favourites.set(next);
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify(next));
  } catch {}
}

export function toggleFavourite(id: Id) {
  const removing = isFavourite(id);
  if (removing) updateFavouriteSettings(clubSettingsKey(id), defaultFavouriteSettings);
  saveFavourites(removing ? favourites.get().filter((x) => x !== id) : [...favourites.get(), id]);
}

/** Moves favourites saved under a club's old AWBB id to its current id (Flemish clubs, ADR 0011). */
export function renameFavourites(aliases: ReadonlyMap<Id, Id>) {
  const current = favourites.get();
  const next = [...new Set(current.map((id) => aliases.get(id) ?? id))];
  if (next.length === current.length && next.every((id, i) => id === current[i])) return;

  const settings = new Map(favouriteSettings.get());
  for (const id of current) {
    const mapped = aliases.get(id);
    if (mapped === undefined || mapped === id) continue;
    const oldKey = clubSettingsKey(id);
    const newKey = clubSettingsKey(mapped);
    const saved = settings.get(oldKey);
    if (!saved) continue;
    if (!settings.has(newKey)) settings.set(newKey, saved);
    settings.delete(oldKey);
  }
  saveSettings(settings);
  saveFavourites(next);
}

// ---------- favourite teams ----------

const TEAM_FAV_KEY = storageKey("favouriteTeams");

export interface FavouriteTeam {
  seasonId: number;
  teamId: Id;
  clubId: Id | null;
  label: string;
}

export const favouriteTeamKey = ({ seasonId, teamId }: Pick<FavouriteTeam, "seasonId" | "teamId">) => `${seasonId}-${teamId}`;

function isFavouriteTeamEntry(value: unknown): value is FavouriteTeam {
  if (typeof value !== "object" || value === null) return false;
  const { seasonId, teamId, clubId, label } = value as Partial<FavouriteTeam>;
  const isSeason = typeof seasonId === "number" && Number.isSafeInteger(seasonId) && seasonId > 0;
  return isSeason && isStoredId(teamId) && (clubId === null || isStoredId(clubId)) && typeof label === "string" && label.trim() !== "";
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
  const removing = isTeamFavourite(team);
  if (removing) updateFavouriteSettings(teamSettingsKey(team), defaultFavouriteSettings);
  const next = removing
    ? favouriteTeams.get().filter((saved) => favouriteTeamKey(saved) !== favouriteTeamKey(team))
    : [...favouriteTeams.get(), team];
  favouriteTeams.set(next);
  try {
    localStorage.setItem(TEAM_FAV_KEY, JSON.stringify(next));
  } catch {}
}
