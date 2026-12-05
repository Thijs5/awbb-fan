# ADR 0011 — AWBB and Basketbal Vlaanderen as data sources

- **Status:** Accepted
- **Date:** 2026-12-03

## Context

The app covers all Belgian club basketball, so it reads two federations: AWBB
(Wallonia-Brussels, awbb.be) and Basketbal Vlaanderen (VBL, the public
`vblcb.wisseq.eu` web service). Both publish the national competitions of
Basketball Belgium (Top Division Men 1/2, Top Division Women, Belgian Cup,
friendlies). VBL's club list also contains 77 AWBB clubs, only for those
national competitions.

A comparison on 2026-12-03 of every duplicated competition found:

- League games, scores and standing order were identical.
- AWBB missed the new date of a rescheduled TDM2 game and had several Cup
  scores that differ from VBL, one copied from another game.
- AWBB has no team names for Cup games between two Flemish teams; VBL has
  more friendlies (Flemish clubs and national teams).
- AWBB awards 3 points per win; VBL uses Basketball Belgium's 2/1.
- Only AWBB has kit colours and venue coordinates. VBL publishes club crests
  separately (`vblapi1.wisseq.eu/vbldataOrgLogo/<club>.jpg`, 404 when a club
  has none).

VBL's club detail also returns board members' addresses, phone numbers,
e-mail addresses and birth dates, and games carry referee names.

## Decision

- **One shared kernel per source** (`server/src/Awbb`, `server/src/Vbl`), each
  mapping upstream records to the slim shapes in `shared/types.ts` before
  anything is cached. `server/src/Basketball/Catalog` combines them; slices
  only use the catalog.
- **IDs:** AWBB keeps its numeric ids, so existing links, favourites and
  calendar subscriptions keep working. VBL ids are VBL GUIDs (`BVBL…`, spaces
  in team GUIDs replaced by `_`; letters can be lower-case). Routes accept both
  forms through one pattern (`Router::ID`, `ID_PATTERN` in `shared/games.ts`).
  VBL team pages reuse their known club's cached programme. This also covers
  teams that appear in a match but are missing from the roster. A cold team
  link may warm the club's shared schedule once. The separate team endpoint is
  a fallback for roster-verified ids missing from the programme. A roster
  team with no fixtures still has a team page.
  Flemish clubs that AWBB also lists keep that AWBB id as `awbbId`; favourites
  saved under it move to the VBL id.
- **National competitions come from VBL.** In the current season, AWBB's
  Basketball Belgium series are left out of the competition list; earlier
  seasons keep AWBB's. AWBB club and team pages show the
  VBL version of their national games.
- **AWBB fills what VBL lacks** in those competitions. Games played in both
  sources are matched by date and score; that links VBL teams and venues to
  AWBB's. Linked teams get AWBB crests and kit colours, Walloon and Brussels
  teams keep their AWBB team and club ids, and linked venues get AWBB
  coordinates. Unmatched AWBB games are still shown, so nothing disappears
  when matching fails. A result that occurs twice on one day in either source
  is not used. When rebuilding the links fails, the previous links stay in use.
  Provincial games reuse the last saved links for shared venues and team kits.
- **VBL has no competition list.** It is built from every club's detail,
  cached for days and fetched in small batches against a separate per-minute
  budget.
- **Flemish venues** without AWBB coordinates are geocoded once with
  OpenStreetMap Nominatim (at most a few per request) and cached for months.
  Club and team schedules use venue addresses and cached coordinates while
  series and calendar requests can fill in missing coordinates.
- VBL only serves the current season; earlier seasons come from AWBB only.

## Consequences

National standings show 2 points per win. Flemish clubs use AWBB's crest when
AWBB has one, else VBL's, served like AWBB logos (resized to 96 px WebP,
cached 30 days, misses 1 day) at `/img/vbl/<club>.webp`, only for clubs in the
cached VBL club list. Clubs without a crest show their initials. The first competition
list after a cold cache can be incomplete for a few minutes while the club
details are fetched. Matching depends on played games, so a new national
competition gets crests, kit colours and AWBB ids once its first games have
results in both sources.
