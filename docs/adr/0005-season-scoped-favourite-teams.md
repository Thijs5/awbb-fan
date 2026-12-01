# ADR 0005 — Season-scoped favourite teams

- **Status:** Accepted
- **Date:** 2026-12-01

## Context

Team short names can be shared by multiple squads within one club. The available
fixtures cover a single season and do not establish that team IDs survive a
season change.

## Decision

Store team favourites separately from club favourites in browser storage, keyed
by the AWBB season and exact team ID. Keep a display label and optional club ID
so saved teams appear on the Favourites screen before any team data is requested.
Past seasons stay visible and removable, with a link to the club's team list when
available. Selecting a past-season favourite never loads the team as a current
squad.

Use cached season metadata to validate team shortcuts on the Favourites screen.
Current-season shortcuts link to the public team page, which loads the team
and uses the same default view for every visitor.

Club game responses include the season used to fetch the games. Team filter
chips use that season when saving a team, including when displaying cached
games. The star changes fill independently of the filter selection.
