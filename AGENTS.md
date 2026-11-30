# AGENTS.md

Guidance for coding agents (and humans) working on awbb-fan.

## Rules

- **Do not commit as Claude or any other AI.** Commits and PRs are authored by
  the repository owner's own git identity only: no `Co-Authored-By: Claude …`
  trailers, no "Generated with …" lines in commit messages or PR descriptions.
- **Phone first.** Most users are on phones. Every screen must be readable at
  390px wide: no truncated scores, team names or dates that matter.
- **Design:** must not look AI-generated or templated — no gradients, glows,
  emoji, glassy cards or purple defaults. Barlow / Barlow Condensed, the warm
  paper palette and one orange accent. Use tabular figures for numbers, not
  monospace fonts.
- **Every feature ships with Playwright e2e tests that write screenshots**
  (phone + desktop, including hover states on desktop) to `e2e/screenshots/`.
  After running them, critically review the screenshots and fix what you find.
  Repeat until the visual check passes.
- **Never expose private upstream data.** AWBB responses contain score-entry
  PINs, bank details, phone numbers and e-mail addresses. The worker maps
  upstream data to the slim types in `shared/types.ts`; never pass raw objects
  through. `e2e/api.spec.ts` checks this.
- Record architectural decisions as ADRs in `docs/adr/`.

## Commands

```sh
npm run dev          # Vite + worker (workerd) with live AWBB data
npm run typecheck    # app + worker
npm test             # unit tests (vitest)
npm run test:e2e     # Playwright, against fixtures, writes screenshots
npm run logos        # rebuild public/logos from live AWBB data
npm run fixtures:record   # re-record e2e fixtures from live data (sanitised)
npm run deploy       # build + wrangler deploy
```

## Architecture

- `worker/` — Cloudflare Worker: `/api/*` JSON, `/ics/*` calendar feeds,
  `/img/*` logo fallback proxy; everything else is static assets (SPA).
  - `awbb.ts` talks to `www.awbb.be/wp-json/bpleagues/v1/proxy` with the
    public `X-WP-Nonce` scraped from a page; results are cached in the Cache
    API. Bump `CACHE_VERSION` when the mapping of cached data changes.
  - `ics.ts` builds RFC 5545 feeds (Europe/Brussels, folded lines).
- `src/` — Lit custom elements rendered in the light DOM (see ADR 0001), one
  global stylesheet `styles.css`, tiny stores in `store.ts`, router in
  `router.ts`, translations FR/NL/EN in `i18n.ts`.
- `public/logos/` — prebuilt 96px WebP club logos + `manifest.json`, rebuilt
  weekly by CI. `public/sw.js` precaches them in the background.
- `e2e/` — Playwright specs; the worker runs with `CLOUDFLARE_ENV=e2e`, which
  points it at `scripts/fixture-server.mjs` serving `fixtures/`.
