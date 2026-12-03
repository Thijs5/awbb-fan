# AGENTS.md

Guidance for coding agents (and humans) working on awbb-fan.

## Rules

- **Do not commit as Claude or any other AI.** Commits and PRs are authored by
  the repository owner's own git identity only: no `Co-Authored-By: Claude …`
  trailers, no "Generated with …" lines in commit messages or PR descriptions.
- **Phone first.** Most users are on phones. Every screen must be readable at
  390px wide: no truncated scores, team names or dates that matter.
  Modals are fullscreen below 760px. See ADR 0004.
- **Design:** must not look AI-generated or templated — no gradients, glows,
  emoji, glassy cards or purple defaults. Barlow / Barlow Condensed, a neutral
  light background and one orange accent. Use tabular figures for numbers, not
  monospace fonts.
- **Reuse UI across the app.** Check [the component gallery](http://localhost:5173/components),
  `src/templates.ts` and the shared elements in `src/elements/` before adding UI.
  Use the same component wherever the app presents the same information or
  action. Share its markup, styles and behavior. Extend it with a compatible
  option when the page needs a different field or layout. When an existing
  duplicate is in scope, move it onto the shared component. Use tokens from
  `src/tokens.css` and update the gallery when a reusable component changes.
  See ADR 0004.
- **Keep view switches steady.** When views share a switcher, keep the controls
  and shared content aligned. For alternate tables such as Standings and
  Statistics, share header height, typography and cell padding, and keep common
  columns in place. Check the switch at 390px and on desktop. See ADR 0004.
- **Every feature ships with Playwright e2e tests that write screenshots**
  (phone + desktop, including hover states on desktop) to `e2e/screenshots/`.
  After running them, critically review the screenshots and fix what you find.
  Repeat until the visual check passes.
- **Never expose private upstream data.** AWBB responses contain score-entry
  PINs, bank details, phone numbers and e-mail addresses. The backend maps
  upstream data to the slim types in `shared/types.ts` (`server/src/Awbb/Mapper.php`);
  never pass raw objects through. Tests check this.
- **Be careful with calls to awbb.be.** Everything goes through the SQLite cache
  (`server/src/Infrastructure/Cache.php`, ADR 0002): pick a TTL that matches how
  often the data changes, never call upstream for ids we can validate locally,
  and keep the e2e "upstream calls" tests green. When the shape of a cached
  value changes, change its cache key (e.g. `clubs/v2`) so old entries are not served.
- **Architecture: vertical slices, SOLID, YAGNI** (ADR 0003). Organise code by
  feature (`server/src/Features/<Feature>/`, one page element per page in
  `src/elements/`); slices never use other slices; share code only once a
  second slice needs it; no framework, DI container or speculative abstractions.
- Record architectural decisions as ADRs in `docs/adr/`.

## Commands

Everything runs in Docker; Node is only needed on the host for the editor/typecheck.

```sh
docker compose up          # dev: http://localhost:5173 (hot reload) → PHP backend on :8080 (live AWBB data)
npm run typecheck          # TypeScript (app + tests)
npm test                   # frontend unit tests (vitest) + PHP unit tests (in Docker)
npm run test:e2e           # Docker: fake awbb.be + production image + Playwright; writes e2e/screenshots/
npm run logos              # rebuild public/logos from live AWBB data
npm run fixtures:record    # re-record e2e fixtures from live data (sanitised)
docker build -t awbb-fan . # production image
```

## Architecture

See ADRs 0001 (Lit), 0002 (PHP + SQLite, Docker), 0003 (vertical slices, SOLID, YAGNI), and 0004 (UI design system).

- `server/` — plain PHP 8.4, no Composer. `app.php` is the composition root
  (routes → slices). `src/Features/<Feature>/` holds one handler per endpoint;
  `src/Awbb/` is the shared kernel (cached AWBB queries + mapping);
  `src/Infrastructure/` has the SQLite cache, the awbb.be client (nonce,
  per-minute budget, call log), clock and config. Tests: `server/tests/run.php`.
- `public/` — static files copied into the build; `.htaccess` routes `/api`,
  `/ics`, `/img` to `app.php` and everything else to the SPA.
- `src/` — Lit custom elements in the light DOM, one per page
  (`src/elements/*-page.ts`), shared templates in `templates.ts`, design
  tokens in `tokens.css`, shared styles in `styles.css`, and FR/NL/EN in `i18n.ts`.
- `public/logos/` — prebuilt 96 px WebP club logos + `manifest.json`, rebuilt
  weekly by CI; `public/sw.js` precaches them.
- `e2e/` — Playwright specs; `compose.test.yaml` runs them against the real
  image with `scripts/fixture-server.mjs` (serving `fixtures/`) as awbb.be.
