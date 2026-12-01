import { Store } from "./store";
import { storageKey } from "./paths";

type Theme = "light" | "dark";

const root = document.documentElement;
const darkPreference = matchMedia("(prefers-color-scheme: dark)");
const systemTheme = (): Theme => darkPreference.matches ? "dark" : "light";
const initial = root.dataset.theme;

export const theme = new Store<Theme>(initial === "light" || initial === "dark" ? initial : systemTheme());

function applyTheme() {
  const current = theme.get();
  root.dataset.theme = current;
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"][data-theme]')) {
    meta.media = meta.dataset.theme === current ? "all" : "not all";
  }
}

applyTheme();
theme.subscribe(applyTheme);
darkPreference.addEventListener("change", () => {
  if (!root.hasAttribute("data-theme-override")) theme.set(systemTheme());
});

export function toggleTheme() {
  const next = theme.get() === "dark" ? "light" : "dark";
  root.dataset.themeOverride = "";
  theme.set(next);
  try {
    localStorage.setItem(storageKey("theme"), next);
  } catch {}
}
