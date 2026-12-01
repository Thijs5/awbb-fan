import { Store } from "./store";
import { storageKey } from "./paths";
import { getParam, route, setParam } from "./router";

type Theme = "light" | "dark";
export const themeModes = ["auto", "light", "dark"] as const;
export type ThemeMode = (typeof themeModes)[number];

const root = document.documentElement;
const darkPreference = matchMedia("(prefers-color-scheme: dark)");
const systemTheme = (): Theme => darkPreference.matches ? "dark" : "light";
const parseMode = (mode: string | null) => themeModes.find((value) => value === mode);
const urlMode = () => parseMode(getParam("theme"));
let preference: ThemeMode = "auto";
try {
  preference = parseMode(localStorage.getItem(storageKey("theme"))) ?? "auto";
} catch {}

export const themeMode = new Store<ThemeMode>(urlMode() ?? preference);

function applyTheme() {
  const mode = themeMode.get();
  const current = mode === "auto" ? systemTheme() : mode;
  root.dataset.themeMode = mode;
  root.dataset.theme = current;
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"][data-theme]')) {
    meta.media = meta.dataset.theme === current ? "all" : "not all";
  }
}

applyTheme();
themeMode.subscribe(applyTheme);
route.subscribe(() => themeMode.set(urlMode() ?? preference));
darkPreference.addEventListener("change", () => {
  if (themeMode.get() === "auto") applyTheme();
});

export function setThemeMode(mode: ThemeMode) {
  const previous = themeMode.get();
  // Keep the previous entry stable when changing the device fallback.
  if (!urlMode() && previous !== mode) setParam("theme", previous, { replace: true });
  preference = mode;
  try {
    localStorage.setItem(storageKey("theme"), mode);
  } catch {}
  setParam("theme", mode);
}
