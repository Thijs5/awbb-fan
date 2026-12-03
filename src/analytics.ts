// Cookieless page-view counting with GoatCounter (ADR 0012). Off unless the
// build sets an endpoint; it never blocks rendering or throws into the app.
// Sends the path, the page title, an external referrer and a coarse device
// class (phone, tablet or desktop) instead of the exact screen size.

import { ID_PATTERN } from "../shared/games";
import { appRelativePath } from "./paths";
import type { Store } from "./store";

/** Public pages, by shape. Anything else is counted as one "not found" page. */
const ID = `(?:${ID_PATTERN})`;
const PAGE = new RegExp(`^/(?:|search|clubs|competitions|(?:club|team|series)/${ID}|match/${ID}/${ID})$`);

/** The page path to count: app-relative, without query or hash. Null skips counting. */
export function pagePath(pathname: string): string | null {
  const path = appRelativePath(pathname);
  if (path === "/components") return null;
  return path !== null && PAGE.test(path) ? path : "/not-found";
}

const SUFFIX = " · BBS";
const DEFAULT_TITLE = "BBS · Belgium Basket Scores"; // shown while a page loads (router.setTitle)
const TITLE_WAIT = 4000;

/** The page's own title for the dashboard ("RBC Auderghem"), or "" while it has none. */
export function pageTitle(documentTitle: string): string {
  return documentTitle !== DEFAULT_TITLE && documentTitle.endsWith(SUFFIX) ? documentTitle.slice(0, -SUFFIX.length) : "";
}

/** Runs `then` once the page has its own title (data pages set it after loading), or after a few seconds. */
function whenTitled(then: () => void) {
  if (pageTitle(document.title)) return then();
  const observer = new MutationObserver(() => {
    if (pageTitle(document.title)) done();
  });
  const timer = setTimeout(() => done(), TITLE_WAIT);
  const done = () => {
    observer.disconnect();
    clearTimeout(timer);
    then();
  };
  observer.observe(document.head, { subtree: true, childList: true, characterData: true });
}

/**
 * GoatCounter's screen-size parameter, coarsened to the app's own layouts: one fixed
 * size per device class, so the exact screen (a fingerprinting signal) is never sent.
 * The sizes sit inside GoatCounter's "phones", "tablets and small laptops" and
 * "computer monitors" groups.
 */
export function deviceSize(viewportWidth: number): string {
  if (viewportWidth < 760) return "360,0,1"; // phone layout (styles.css breakpoint)
  if (viewportWidth < 1200) return "1280,0,1"; // tablet
  return "1920,0,1"; // desktop
}

/** Only an https endpoint enables counting. */
export function countEndpoint(value: string | null | undefined): URL | null {
  try {
    const url = new URL(value ?? "");
    return url.protocol === "https:" && !url.search && !url.hash ? url : null;
  } catch {
    return null;
  }
}

/** Visitors who ask not to be tracked, and automated browsers, are never counted. */
export function optedOut(nav: Navigator & { globalPrivacyControl?: boolean }, win: { doNotTrack?: string | null }) {
  return nav.globalPrivacyControl === true || nav.doNotTrack === "1" || win.doNotTrack === "1" || nav.webdriver === true;
}

const configuredEndpoint = () => countEndpoint(document.querySelector<HTMLMetaElement>('meta[name="goatcounter"]')?.content);

/** Whether this build counts visits (for the footer notice; visitors who opt out are still not counted). */
export const analyticsConfigured = () => !import.meta.env.DEV && configuredEndpoint() !== null;

/** Reads the endpoint the build put in index.html and counts each page change. */
export function startAnalytics(route: Store<string>) {
  try {
    if (import.meta.env.DEV) return;
    const endpoint = configuredEndpoint();
    if (!endpoint || optedOut(navigator, window as { doNotTrack?: string | null })) return;

    let counted: string | null = null;
    let referrer = externalReferrer();
    const send = (params: Record<string, string>) => {
      try {
        if (!navigator.onLine) return;
        const url = new URL(endpoint);
        for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
        url.searchParams.set("rnd", Math.random().toString(36).slice(2, 7));
        void fetch(url, {
          mode: "no-cors", credentials: "omit", cache: "no-store", keepalive: true, referrerPolicy: "no-referrer",
          signal: typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(10_000) : undefined,
        }).catch(() => {});
      } catch {
        // Counting is best effort.
      }
    };
    const countPage = () => {
      const path = pagePath(location.pathname);
      if (path === null || path === counted) return;
      counted = path;
      const from = referrer;
      referrer = "";
      whenTitled(() => {
        // Left the page before its title arrived: count it without one.
        const title = pagePath(location.pathname) === path ? pageTitle(document.title) : "";
        send({ p: path, t: title, r: from, s: deviceSize(innerWidth) });
      });
    };
    const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

    idle(() => {
      countPage();
      if (standalone) send({ p: "pwa-launch", e: "true" });
      route.subscribe(() => idle(countPage));
      addEventListener("appinstalled", () => send({ p: "pwa-install", e: "true" }));
    });
  } catch {
    // Counting is best effort.
  }
}

function externalReferrer() {
  try {
    const from = new URL(document.referrer);
    return from.origin === location.origin ? "" : from.origin;
  } catch {
    return "";
  }
}

function idle(callback: () => void) {
  if ("requestIdleCallback" in window) requestIdleCallback(callback, { timeout: 5000 });
  else setTimeout(callback, 2000);
}
