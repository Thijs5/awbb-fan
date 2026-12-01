// History-API router: a store holding the current location, link
// interception, and query-parameter helpers.

import { Store } from "./store";
import { appRelativePath } from "./paths";

const current = () => location.pathname + location.search;

export const route = new Store<string>(current());
addEventListener("popstate", () => route.set(current()));

export function navigate(to: string, { state = null, replace = false }: { state?: object | null; replace?: boolean } = {}) {
  if (to === current()) return;
  if (replace) history.replaceState(state, "", to);
  else history.pushState(state, "", to);
  scrollTo(0, 0);
  route.set(current());
}

export function getParam(name: string): string | null {
  return new URLSearchParams(location.search).get(name);
}

/** Changes a query parameter without adding a history entry. */
export function setParam(name: string, value: string | null) {
  const p = new URLSearchParams(location.search);
  if (value === null || value === "") p.delete(name);
  else p.set(name, value);
  const qs = p.toString();
  history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + location.hash);
  route.set(current());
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
  document.title = title ? `${title} · AWBB` : "AWBB";
}
