# ADR 0007 — Recent form on upcoming schedules

- **Status** Accepted
- **Date** 2026-12-01

Club, team and weekly Favourites schedules load form separately for the
distinct series in the displayed upcoming fixtures. The form endpoint validates
series IDs against the cached current-season list and reads the same cached
standings as the series page.
It returns only the outcome sequences keyed by team ID. Upcoming cards with
both team names show both teams' form when available. The compact schedule
shows the opponent's form. Cards show up to five results on all screens. On
phones the form sits below its team so the badges stay readable and long
names have room to wrap. This adds some height to rows with form and keeps
the information visible without opening another view.

The endpoint avoids fetching a full series schedule solely to show form.
Standings use the existing game-based TTL when the series schedule is cached,
with 30 minutes as the fallback. Fixtures render independently of form so a
failed or unavailable ranking leaves the schedule usable.
