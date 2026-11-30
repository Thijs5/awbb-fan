# ADR 0001 — Use Lit for the frontend

- **Status:** Accepted
- **Date:** 2026-11-30
- **Deciders:** Thijs Dickmans

## Context

awbb-fan is used mostly on phones, often on mobile data in sports halls. The
frontend is small: five routes (my club, clubs, competitions, series, not found),
a handful of shared pieces (game list, standings table, calendar card, chips) and
two bits of app-wide state (favourite club, language).

The first version was built with React 19 + Vite. React and React DOM made up
~45 kB of the ~77 kB gzipped JavaScript, plus `@vitejs/plugin-react`,
`@types/react` and `@types/react-dom` as extra dependencies to keep up to date.

We want:

1. **Speed on low-end phones** — less JavaScript to download, parse and execute
   before the first game list shows.
2. **Less dependency management** — few packages, built on web standards that
   do not churn, so the project can sit untouched for a season and still build.

## Decision

Build the frontend with **[Lit](https://lit.dev)** (custom elements + `lit-html`
templates), as the only runtime UI dependency.

- Pages and the app shell are `LitElement` custom elements.
- Components render into the **light DOM** (`createRenderRoot() { return this; }`)
  so one global stylesheet styles the whole app. Shadow DOM style isolation buys
  nothing in a single app with one design system, and would force us to
  duplicate or adopt shared styles into every component.
- Shared UI pieces that hold no state (game card, standings table, chips…) are
  plain functions returning `html` templates, not components.
- App state (favourite club, language, current route) lives in tiny stores; a
  `ReactiveController` re-renders the elements that use them.
- Routing is a small History-API router with link interception — no router
  package.
- No CSS framework, no UI kit; fonts are self-hosted via `@fontsource`.

## Alternatives considered

| Option | Why not |
|---|---|
| **React 19** (first version) | ~45 kB gzipped runtime and three extra dev dependencies for a five-page app. |
| **Preact** | Small (~4 kB) and a drop-in for the React code, but keeps us in the React ecosystem (JSX tooling, compat layer, types) rather than on web standards. |
| **Vanilla custom elements** | Smallest, but we'd hand-write DOM diffing and templating that Lit already does well in ~5 kB. |
| **Svelte / Solid** | Small output, but each adds a compiler and its own plugin to the build — more tooling to maintain, not less. |

## Consequences

**Positive**

- Runtime UI dependency drops from React + React DOM to Lit (~5 kB gzipped).
- Fewer packages to update: `lit` replaces `react`, `react-dom`,
  `@vitejs/plugin-react`, `@types/react`, `@types/react-dom`.
- Custom elements are a browser standard; components can later be reused
  outside the app, e.g. an embeddable "next game" widget for club websites.

**Negative / risks**

- Light-DOM rendering gives up `<slot>` composition; we don't need it.
- Fewer ready-made components and examples than React. Acceptable: we use no
  third-party UI components.
- Lit reactive properties must be declared (`static properties`) rather than
  inferred; forgetting one means the element won't re-render. Covered by the
  e2e tests.

## Verification

The Playwright e2e suite (phone + desktop, with screenshots) must pass
unchanged in behaviour after the migration, and the gzipped JS bundle must be
smaller than the React build (77 kB).
