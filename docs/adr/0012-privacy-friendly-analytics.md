# ADR 0012 — Privacy-friendly analytics

- **Status:** Accepted (2026-12-03, site `belgium-basket-scores.goatcounter.com`)
- **Date:** 2026-12-03

## Context

The owner wants to know which pages people use, where they come from, and how
they use the app: page views per page, referrers, languages, screen sizes, and
installed-app versus browser use. Visitors are mostly in Belgium. The app must
not set cookies or ask for consent, and analytics must never slow down or break
a page. That includes offline use and the service worker (ADR 0006). The
analytics must fit both deployments: the Docker image and the FTPS upload to
shared hosting.

| Option | Cookies / identifiers | SPA page views | Cost | Hosting fit | Ad blockers | Owner gets |
|---|---|---|---|---|---|---|
| GoatCounter, hosted | None. Sessions are an 8-hour in-memory key; IP and User-Agent are not stored | Manual `count()` or the `/count` endpoint | Free for reasonable public use | Nothing to host | Blocked by common filter lists | Paths, referrers, browsers, systems, screen sizes, countries, languages, campaigns, events |
| GoatCounter, self-hosted | Same | Same | Server time | Needs a Go binary and a database; does not fit FTPS shared hosting | Better on a first-party domain | Same |
| Plausible Cloud | None | Built in | No free plan; Starter about $9/month for 10k views | Nothing to host | Blocked unless proxied | Similar, plus goals and properties on higher plans |
| Plausible CE, self-hosted | None | Built in | Server time | Needs Elixir, Postgres and ClickHouse | Better on own domain | Same |
| Umami Cloud / self-hosted | None | Built in | Free Hobby plan with limits; self-hosting needs Node and PostgreSQL | No PHP option | Blocked unless proxied | Similar |
| Own PHP endpoint into SQLite | None | Our own call | Free | Fits both deployments | First-party, rarely blocked | Only what we build: no dashboard, bot filtering or geo lookup. Extra writes to the cache database |

## Decision

Use hosted GoatCounter. Do not load its `count.js`. The app sends GoatCounter's
documented `/count` request with `fetch` (`no-cors`, `credentials: "omit"`,
`referrerPolicy: "no-referrer"`, `keepalive`). This runs no third-party code in
the page. `count.js` also forwards `location.search`, and it does not check Do
Not Track.

- **Configuration.** Counting is off unless the build sets
  `VITE_GOATCOUNTER_URL` to an `https://…/count` endpoint. It is never active in
  development (`vite` dev server), on `/components`, or in automated browsers
  (`navigator.webdriver`). The published Docker image is built without it.
  Do Not Track and Global Privacy Control disable counting.
- **What is sent.** Each page change sends one view. The view contains the
  app-relative path without query or hash. Public club, team, series and match
  ids remain. Unknown paths are sent as `/not-found`. Each view also sends the
  page's own title (a club, team or competition name), once a data page has
  loaded it, so the dashboard shows names instead of ids. The first view also
  sends the referring site's origin. Instead of the screen size, each view
  sends a device class (phone, tablet or desktop, from the app's own layout
  breakpoints) as one fixed size per class (see Consequences). A launch from the
  installed app sends a `pwa-launch` event. An install sends a `pwa-install`
  event. Nothing is stored on the device.
- **Never affecting the page.** Counting starts after the app has rendered, on
  idle. Requests are fire-and-forget with a 10-second timeout. Errors are
  swallowed. The app skips counting while offline and does not queue views.
  The service worker only handles same-origin requests, so counts pass through
  it untouched and are never cached.

## Consequences

- GoatCounter receives the visitor's IP address and User-Agent with each view.
  It uses them in memory for sessions and country lookup and does not store
  them. This is personal data processing under the GDPR on the basis of
  legitimate interest. No consent banner is planned. Stricter readings of
  ePrivacy Article 5(3) also cover reading device properties such as screen
  size (EDPB Guidelines 2/2023), so the exact screen size is not sent
  (2026-12-03). The owner wants phone/tablet/desktop use, so `s` carries only
  that class: the window width is reduced to one of three fixed sizes. Under the
  strictest reading this still reads a device property, but it cannot single
  out a device. Browser and system still come from the User-Agent. The footer
  says that anonymous visit statistics are collected without cookies, only in
  builds that count. This is not legal advice.
- Ad blockers that list goatcounter.com will hide some visitors. A first-party
  proxy could recover them later. It is not built now (YAGNI).
- Changing or removing the endpoint needs a rebuild and redeploy. Installed
  apps pick it up with the next shell update.
- If a Content-Security-Policy is added later, it must allow
  `connect-src https://<code>.goatcounter.com`.
