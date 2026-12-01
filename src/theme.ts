import { Store } from "./store";
import { storageKey } from "./paths";

type Theme = "light" | "dark";
export const themeModes = ["auto", "light", "dark"] as const;
export type ThemeMode = (typeof themeModes)[number];

const root = document.documentElement;
const darkPreference = matchMedia("(prefers-color-scheme: dark)");
const systemTheme = (): Theme => darkPreference.matches ? "dark" : "light";
const initial = root.dataset.themeMode;

export const themeMode = new Store<ThemeMode>(initial === "light" || initial === "dark" ? initial : "auto");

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
darkPreference.addEventListener("change", () => {
  if (themeMode.get() === "auto") applyTheme();
});

export function setThemeMode(mode: ThemeMode) {
  themeMode.set(mode);
  try {
    localStorage.setItem(storageKey("theme"), mode);
  } catch {}
}
