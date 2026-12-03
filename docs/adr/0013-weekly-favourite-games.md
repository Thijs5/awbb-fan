# ADR 0013 — Weekly games on Favourites

- **Status** Accepted
- **Date** 2026-12-03

## Context

Favourites can include clubs and season-scoped teams. A match can appear in
multiple saved schedules, and a user returning from a match needs to land on
the week they were browsing.

## Decision

Reuse the public club and team JSON endpoints and their existing browser and
server caches. Load the current-season schedules for saved clubs and teams.
Use season metadata to exclude past-season team favourites, as specified by
ADR 0005. Resolve old club IDs through the club directory when available.

Combine games by their public match identity (series ID and game ID). Select
a Monday through Sunday range in Brussels local time and filter the schedules
in the browser. Navigating between weeks reuses the loaded schedules. Store
the selected Monday in `?week=YYYY-MM-DD` and omit the parameter when selecting
the current week.
