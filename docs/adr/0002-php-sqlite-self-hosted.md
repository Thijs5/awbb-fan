# ADR 0002 — Self-hosted PHP backend with an SQLite cache

- **Status:** Accepted (supersedes the Cloudflare Worker backend)
- **Date:** 2026-11-30
- **Deciders:** Thijs Dickmans

## Context

The first backend was a Cloudflare Worker. It worked, but:

- We want to **host the app ourselves**, on hardware or hosting we control.
- We must be **careful with the number of calls to awbb.be**. The Worker's
  Cache API is per data centre (and has no effect on `*.workers.dev`), so
  each location — and every cold start — refetched data from AWBB. One shared,
  persistent cache is what we need.

## Decision

- Backend in **plain PHP 8.4** (no framework, no Composer dependencies):
  `server/` serves `/api/*`, `/ics/*` and `/img/*`; everything else is the static
  Lit build (ADR 0001), served by Apache with an SPA fallback.
- **SQLite** (`pdo_sqlite`) as the cache for every AWBB response:
  - smart TTLs: game data 5 min on match days, up to 6 h otherwise; standings
    follow their series' games; clubs/series lists 24 h; venues 7 days; the
    WordPress nonce 6 h;
  - **stale-while-revalidate**: an expired entry is served immediately and
    refreshed after the response is sent;
  - **single flight**: a lock row makes sure concurrent requests trigger at most
    one upstream call per key;
  - **stale-if-error**: if awbb.be fails, the last good data is served (up to
    7 days old);
  - **negative caching** of unknown teams/series;
  - an **upstream budget** (default 60 calls/minute) so a scraper hitting our
    API with random ids cannot turn us into a load generator for awbb.be;
  - every upstream call is logged (`upstream_log` table) to keep an eye on it.
- Individual game feeds use `/ics/game/{seriesId}/{id}.ics`. The series ID
  identifies the cached games list used by the match page. The calendar handler
  finds the game in that list and publishes it with the same event UID as the
  other feeds.
- Club logos stay prebuilt static WebP files (`public/logos`); unknown ones go
  through `/img/*`, which resizes with GD and caches the result in SQLite.
- **Docker** for development, tests and deployment:
  - `Dockerfile` builds the frontend (Node) and produces a `php:8.4-apache`
    image; the SQLite file lives in a volume;
  - `compose.yaml` — development (PHP container + Vite dev server with HMR);
  - `compose.test.yaml` — e2e tests: fixture server (fake awbb.be) + the real
    app image + Playwright.

## Alternatives considered

| Option | Why not |
|---|---|
| Keep the Cloudflare Worker | Not self-hosted; cache is not shared or persistent, so more AWBB calls. |
| Worker + KV | Free tier allows 1,000 KV writes/day — too few for 5-minute game data. |
| Node/Bun backend | Fine technically, but PHP + Apache runs on practically any (shared) host and on a Synology NAS (Web Station) without extra runtime. |
| PHP framework (Laravel/Slim) | Adds Composer dependencies for a handful of routes. |
| MySQL/Redis cache | Extra service to run; SQLite is a single file and plenty for this load. |

## Consequences

- One host serves everything; no free global CDN in front of it. Static assets
  get long-lived cache headers; put a CDN in front later if needed.
- The game-mapping and calendar code moved from TypeScript to PHP. The frontend
  keeps small TypeScript helpers (colours, head-to-head meetings) for the UI, so those
  two exist in both languages and are covered by tests on both sides.
- Hosting is no longer free unless it runs on own hardware (e.g. a NAS).
