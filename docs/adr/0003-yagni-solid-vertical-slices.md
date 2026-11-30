# ADR 0003 — YAGNI, SOLID and vertical slice architecture

- **Status:** Accepted
- **Date:** 2026-11-30
- **Deciders:** Thijs Dickmans

## Context

awbb-fan is a small app maintained by one person in spare time. Code must stay
easy to change: a feature (e.g. "competition calendar feed") should be found,
understood and changed in one place, without touching unrelated code or
wading through layers of abstractions built "for later".

## Decision

### Vertical slice architecture

Code is organised **by feature, not by technical layer**. A slice owns
everything one use case needs: request parsing, the AWBB queries it makes,
mapping to the response, and the response itself.

Backend (`server/src/`):

```
Features/
  Meta/ShowMeta.php            GET /api/meta
  Clubs/ListClubs.php          GET /api/clubs
  Clubs/ShowClub.php           GET /api/clubs/{id}
  Teams/ShowTeam.php           GET /api/teams/{id}
  Series/ListSeries.php        GET /api/series
  Series/ShowSeries.php        GET /api/series/{id}
  Calendar/                    GET /ics/{club|team|series}/{id}.ics
  Logos/ServeLogo.php          GET /img/...
Awbb/        shared kernel: cached AWBB queries + mapping of AWBB records
Http/        tiny router, request and response
Infrastructure/  cache (SQLite), upstream client, clock, config
```

Frontend (`src/`): one custom element per page (`club-page`, `team-page`,
`series-page`, `match-page`, …) holds that page's data loading and rendering.
Pages reuse shared UI templates and elements when the underlying behavior matches.
[ADR 0004](0004-ui-design-system.md) defines the frontend reuse workflow.

Rules:

- A slice may use the shared kernel (`Awbb/`, `Infrastructure/`, `Http/`) but
  **never another slice**. If two slices need the same thing, move it to the
  kernel — and only then (see YAGNI).
- New endpoints or pages start as a new slice; tests follow the slice
  (an e2e spec per feature, unit tests next to tricky logic).

### SOLID, applied pragmatically

- **S**ingle responsibility: one handler per endpoint; the cache only caches;
  the upstream client only talks to awbb.be.
- **O**pen/closed: adding a feature means adding a slice and one route line,
  not editing existing slices.
- **L**iskov: substitutable collaborators where tests need them (e.g. `Clock`
  → `FixedClock`).
- **I**nterface segregation: handlers depend on the few things they use, passed
  in the constructor — no god objects.
- **D**ependency inversion: handlers receive their collaborators (cache,
  AWBB queries, clock, config) through constructor injection, wired by hand
  in one composition root (`server/app.php`). No DI container.

### YAGNI

Build what is needed now, in the simplest way that is correct:

- no framework, no DI container, no ORM, no repository/service layers "in case";
- no interface for a class with a single implementation, unless a test needs a
  substitute;
- no configuration options nobody uses; no generic abstractions until the
  third copy (rule of three);
- delete code that is no longer used.

YAGNI does **not** cover correctness, privacy (never leak private AWBB fields),
the budget for calls to awbb.be, accessibility or tests — those are needed now.

## Consequences

- Features are easy to find and change in isolation; reviewers read one folder.
- Some duplication between slices is accepted until it is clearly shared.
- The shared kernel must stay small and stable; growing it needs a reason
  (two or more slices using it).
