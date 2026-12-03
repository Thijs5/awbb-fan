// History-API router: a store holding the current location, link
// interception, and query-parameter helpers.

import { Store } from "./store";
import { appRelativePath } from "./paths";

const current = () => location.pathname + location.search;

export const route = new Store<string>(current());
addEventListener("popstate", () => route.set(current()));

export function navigate(to: string, { state = null, replace = false }: { state?: object | null; replace?: boolean } = {}) {
  const theme = getParam("theme");
  if (theme === "auto" || theme === "light" || theme === "dark") {
    const target = new URL(to, location.href);
    if (target.origin === location.origin && !target.searchParams.has("theme")) {
      target.searchParams.set("theme", theme);
      to = target.pathname + target.search + target.hash;
    }
  }
  if (to === current()) return;
  if (replace) history.replaceState(state, "", to);
  else history.pushState(state, "", to);
  scrollTo(0, 0);
  route.set(current());
}

export function getParam(name: string): string | null {
  return new URLSearchParams(location.search).get(name);
}

export function setParam(name: string, value: string | null, options?: { replace?: boolean }) {
  setParams({ [name]: value }, options);
}

/** Update the current view without moving focus or scrolling to the top. */
export function setParams(values: Record<string, string | null>, { replace = false } = {}) {
  const p = new URLSearchParams(location.search);
  const before = p.toString();
  for (const [name, value] of Object.entries(values)) {
    if (value === null || value === "") p.delete(name);
    else p.set(name, value);
  }
  const qs = p.toString();
  if (qs === before) return;
  const url = location.pathname + (qs ? "?" + qs : "") + location.hash;
  const state = history.state;
  if (replace) history.replaceState(state, "", url);
  else history.pushState(state?.searchBackSteps ? { ...state, searchBackSteps: state.searchBackSteps + 1 } : state, "", url);
  route.set(current());
}

export function visibleLimit(defaultLimit: number): number {
  const raw = getParam("limit");
  const value = raw && /^[1-9]\d*$/.test(raw) ? Number(raw) : 0;
  return Number.isSafeInteger(value) && value > defaultLimit ? value : defaultLimit;
}

export function isPlainClick(event: MouseEvent) {
  return !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

/** Turns same-origin <a> clicks inside `root` into client-side navigation. */
export function interceptLinks(root: HTMLElement) {
  root.addEventListener("click", (e) => {
    if (!isPlainClick(e)) return;
    const a = (e.target as Element).closest?.("a");
    if (!a || a.target || a.hasAttribute("download")) return;
    const url = new URL(a.href, location.href);
    const path = appRelativePath(url.pathname);
    if (url.origin !== location.origin || url.hash || path === null || /^\/(ics|api|img|logos)\//.test(path)) return;
    e.preventDefault();
    navigate(url.pathname + url.search);
  });
}

export function setTitle(title: string | null) {
  document.title = title ? `${title} · BBS` : "BBS · Belgium Basket Scores";
}
