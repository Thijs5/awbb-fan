# ADR 0014 — Favourite aliases and games settings

- **Status** Accepted
- **Date** 2026-12-03

Store aliases and games preferences in browser storage, keyed by club ID or by
season and team ID. Existing favourites keep their official names and continue
to contribute games by default. Move settings with club IDs during the AWBB to
VBL migration, and clear them when a favourite is removed.

Resolve names at render time using public IDs. A team alias takes precedence
over a club alias. When a team name contains its official club name, substitute
the club alias and retain the category and squad suffix. Search accepts both
official club names and aliases. API responses and shared URLs keep their
public names and identifiers.

Load schedules only for favourites that contribute games. Keep the existing
weekly range and match deduplication, so any enabled favourite can contribute
a game shared by multiple schedules.
