// Client for the (unofficial) AWBB data API.
//
// awbb.be's WordPress site proxies its league backend at
//   /wp-json/bpleagues/v1/proxy?_path=<endpoint>&<params>
// Requests need the public `X-WP-Nonce` that WordPress embeds in every page as
// `"rest_nonce":"…"`. We scrape it, keep it for a while, and refresh it when the
// proxy answers 401/403.

import type { Club, Game, GameStatus, Organization, Season, Series, Side, Standing } from "../shared/types";

export interface Env {
  AWBB_ORIGIN: string;
  AWBB_IMG_ORIGIN: string;
  /** Optional resizing proxy (wsrv.nl). Club logos upstream can be several MB. */
  IMG_RESIZER?: string;
  ASSETS: Fetcher;
}

const USER_AGENT = "awbb-fan/1.0 (unofficial fan app)";
const NONCE_PAGE = "/competitions-awbb/";
const NONCE_TTL_MS = 60 * 60 * 1000;

let nonce: { value: string; at: number } | null = null;

export class UpstreamError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
  }
}

async function getNonce(env: Env, force = false): Promise<string> {
  if (!force && nonce && Date.now() - nonce.at < NONCE_TTL_MS) return nonce.value;
  const res = await fetch(env.AWBB_ORIGIN + NONCE_PAGE, {
    headers: { "User-Agent": USER_AGENT, Accept: "text/html" },
    cf: { cacheTtl: 0 },
  } as RequestInit);
  if (!res.ok) throw new UpstreamError(`nonce page answered ${res.status}`);
  const html = await res.text();
  const match = html.match(/"rest_nonce":"([A-Za-z0-9]+)"/);
  if (!match) throw new UpstreamError("nonce not found on awbb.be");
  nonce = { value: match[1], at: Date.now() };
  return nonce.value;
}

/** Raw GET against the AWBB proxy. */
async function rawGet(env: Env, path: string, params: Record<string, string | number> = {}): Promise<unknown> {
  const url = new URL(env.AWBB_ORIGIN + "/wp-json/bpleagues/v1/proxy");
  url.searchParams.set("_path", path);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));

  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json",
        "X-WP-Nonce": await getNonce(env, attempt > 0),
      },
    });
    if ((res.status === 401 || res.status === 403) && attempt === 0) continue;
    if (!res.ok) throw new UpstreamError(`awbb.be answered ${res.status} for ${path}`);
    return res.json();
  }
  throw new UpstreamError("awbb.be refused the request");
}

/** Bump when the shape or mapping of cached data changes, so stale entries are ignored. */
const CACHE_VERSION = 2;

/**
 * Cached, transformed upstream call. The transformed (slim) result is stored in
 * the Cache API so large upstream payloads (the club list is ~1.5 MB) are only
 * parsed once per TTL per data centre.
 */
async function cached<T>(
  ctx: ExecutionContext,
  key: string,
  ttlSeconds: number,
  load: () => Promise<T>,
): Promise<T> {
  const cache = caches.default;
  const cacheKey = new Request(`https://cache.awbb-fan.internal/v${CACHE_VERSION}/${key}`);
  const hit = await cache.match(cacheKey);
  if (hit) return hit.json() as Promise<T>;
  const value = await load();
  const res = new Response(JSON.stringify(value), {
    headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${ttlSeconds}` },
  });
  ctx.waitUntil(cache.put(cacheKey, res));
  return value;
}

// ---------- mapping helpers ----------

type Raw = Record<string, any>;
const elements = (data: unknown): Raw[] => ((data as Raw)?.elements ?? []) as Raw[];
const str = (v: unknown) => (typeof v === "string" ? v.trim() : v == null ? "" : String(v));
const num = (v: unknown): number | null => (v === null || v === undefined || v === "" ? null : Number(v));

/** "Bruxelles (forest)" → "Bruxelles (Forest)". */
export const tidyPlace = (s: string) => s.replace(/(^|[\s(])(\p{Ll})/gu, (_, p: string, c: string) => p + c.toUpperCase());

export function logoPath(path: unknown): string | null {
  const p = str(path).replace(/^\/+/, "");
  return /^uploads\d*\//.test(p) ? "/img/" + p : null;
}

function gameStatus(g: Raw): GameStatus | null {
  switch (Number(g.game_status_id)) {
    case 2:
      return "played";
    case 3:
      return "stopped";
    case 4:
      return "cancelled";
    case 6:
      return "postponed";
    case 1:
      return Number(g.date_status_id) > 0 ? "postponed" : "scheduled";
    default:
      return null; // 5 = trash, 9 = BYE
  }
}

function side(g: Raw, which: "home" | "away", played: boolean): Side {
  return {
    teamId: Number(g[`${which}_team_id`]),
    team: str(g[`${which}_team_short_name`]) || str(g[`${which}_team_name`]),
    teamFull: str(g[`${which}_team_name`]),
    clubId: num(g[`${which}_club_id`]),
    club: str(g[`${which}_club_name`]),
    logo: logoPath(g[`${which}_club_logo_img_url`]),
    score: played ? num(g[`${which}_score`]) : null,
    forfeit: Number(g[`${which}_forfeit_status_id`]) > 0,
  };
}

export function toGame(g: Raw): Game | null {
  const status = gameStatus(g);
  if (!status || !g.date) return null;
  const played = status === "played";
  return {
    id: Number(g.id),
    ref: str(g.reference),
    date: str(g.date).slice(0, 10),
    time: g.time ? str(g.time).slice(0, 5) : null,
    status,
    seriesId: Number(g.serie_id),
    series: str(g.serie_name),
    seriesShort: str(g.serie_short_name) || str(g.serie_name),
    round: g.round ? str(g.round) : null,
    home: side(g, "home", played),
    away: side(g, "away", played),
    venue: { id: num(g.venue_id), name: str(g.venue_name), city: str(g.venue_city) },
  };
}

const byKickoff = (a: Game, b: Game) =>
  (a.date + (a.time ?? "99")).localeCompare(b.date + (b.time ?? "99")) || a.id - b.id;

function parseForm(v: unknown): Standing["form"] {
  try {
    const arr = typeof v === "string" ? JSON.parse(v) : v;
    return Array.isArray(arr) ? arr.filter((x) => x === "W" || x === "L" || x === "D") : [];
  } catch {
    return [];
  }
}

function toSeries(s: Raw): Series {
  return {
    id: Number(s.id),
    name: str(s.name),
    shortName: str(s.short_name) || str(s.name),
    competition: str(s.competition_name),
    competitionOrder: Number(s.competition_order ?? 0),
    divisionOrder: Number(s.division_order ?? 0),
    order: Number(s.order ?? 0),
    organizationId: Number(s.organization_id),
    organization: str(s.organization_short_name) || str(s.organization_name),
    hasRanking: Number(s.rule_with_rankings ?? s.rule_with_ranking ?? 1) !== 0,
  };
}

// ---------- public data functions ----------

const HOUR = 3600;

export function getSeasons(env: Env, ctx: ExecutionContext): Promise<Season[]> {
  return cached(ctx, "seasons", 6 * HOUR, async () => {
    const today = new Date().toISOString().slice(0, 10);
    const list = elements(await rawGet(env, "season/byMyLeague")).map((s) => ({
      id: Number(s.id),
      name: str(s.name),
      start: str(s.start_date),
      end: str(s.end_date),
      current: false,
    }));
    list.sort((a, b) => b.start.localeCompare(a.start));
    const current = list.find((s) => s.start <= today && today <= s.end) ?? list[0];
    if (current) current.current = true;
    return list;
  });
}

export async function currentSeasonId(env: Env, ctx: ExecutionContext): Promise<number> {
  const seasons = await getSeasons(env, ctx);
  const s = seasons.find((x) => x.current) ?? seasons[0];
  if (!s) throw new UpstreamError("no seasons available");
  return s.id;
}

export function getOrganizations(env: Env, ctx: ExecutionContext): Promise<Organization[]> {
  return cached(ctx, "organizations", 24 * HOUR, async () =>
    elements(await rawGet(env, "organization/byMyLeague")).map((o) => ({
      id: Number(o.id),
      name: str(o.name),
      shortName: str(o.short_name) || str(o.name),
    })),
  );
}

export function getClubs(env: Env, ctx: ExecutionContext): Promise<Club[]> {
  return cached(ctx, "clubs", 12 * HOUR, async () =>
    elements(await rawGet(env, "club/byMyLeague", { club_status_id: 1 }))
      .map((c) => ({
        id: Number(c.id),
        ref: num(c.reference),
        name: str(c.name),
        city: tidyPlace(str(c.city)),
        province: str(c.province),
        logo: logoPath(c.logo_img_url),
      }))
      .sort((a, b) => a.name.localeCompare(b.name, "fr")),
  );
}

export function getSeriesList(env: Env, ctx: ExecutionContext, seasonId: number): Promise<Series[]> {
  return cached(ctx, `series/${seasonId}`, 6 * HOUR, async () =>
    elements(await rawGet(env, "serie/byMyLeague", { season_id: seasonId })).map(toSeries),
  );
}

export function getSeries(env: Env, ctx: ExecutionContext, id: number): Promise<Series> {
  return cached(ctx, `serie/${id}`, 6 * HOUR, async () => {
    const data = (await rawGet(env, `serie/${id}`)) as Raw;
    if (!data?.data?.id) throw new UpstreamError("series not found", 404);
    return toSeries(data.data);
  });
}

const GAMES_TTL = 5 * 60;

export function getClubGames(env: Env, ctx: ExecutionContext, clubId: number, seasonId: number): Promise<Game[]> {
  return cached(ctx, `games/club/${clubId}/${seasonId}`, GAMES_TTL, async () =>
    elements(await rawGet(env, "game/byMyLeague", { club_id: clubId, season_id: seasonId }))
      .map(toGame)
      .filter((g): g is Game => g !== null)
      .sort(byKickoff),
  );
}

export function getTeamGames(env: Env, ctx: ExecutionContext, teamId: number, seasonId: number): Promise<Game[]> {
  return cached(ctx, `games/team/${teamId}/${seasonId}`, GAMES_TTL, async () =>
    elements(await rawGet(env, "game/byMyLeague", { team_id: teamId, season_id: seasonId }))
      .map(toGame)
      .filter((g): g is Game => g !== null)
      .sort(byKickoff),
  );
}

export function getSeriesGames(env: Env, ctx: ExecutionContext, seriesId: number): Promise<Game[]> {
  return cached(ctx, `games/serie/${seriesId}`, GAMES_TTL, async () =>
    elements(await rawGet(env, "game/byMyLeague", { serie_id: seriesId }))
      .map(toGame)
      .filter((g): g is Game => g !== null)
      .sort(byKickoff),
  );
}

export function getStandings(env: Env, ctx: ExecutionContext, seriesId: number): Promise<Standing[]> {
  return cached(ctx, `ranking/${seriesId}`, GAMES_TTL, async () =>
    elements(await rawGet(env, "ranking/byMyLeague", { serie_id: seriesId }))
      .map((r, i) => ({
        position: num(r.position) ?? i + 1,
        teamId: Number(r.team_id),
        team: str(r.team_short_name) || str(r.team_name),
        clubId: num(r.club_id),
        logo: logoPath(r.club_logo_img_url),
        played: Number(r.played ?? 0),
        wins: Number(r.wins ?? 0),
        losses: Number(r.losses ?? 0),
        draws: Number(r.draws ?? 0),
        forfeits: Number(r.forfeits ?? 0),
        pointsFor: Number(r.score_for ?? 0),
        pointsAgainst: Number(r.score_against ?? 0),
        points: Number(r.points ?? 0),
        form: parseForm(r.result_sequence),
      }))
      .sort((a, b) => a.position - b.position),
  );
}

export interface VenueAddress {
  name: string;
  street: string;
  zip: string;
  city: string;
  lat: number | null;
  lng: number | null;
}

/** All venues (one upstream call, ~190 kB) keyed by id; used for calendar locations. */
export function getVenues(env: Env, ctx: ExecutionContext): Promise<Record<string, VenueAddress>> {
  return cached(ctx, "venues", 24 * HOUR, async () => {
    const out: Record<string, VenueAddress> = {};
    for (const v of elements(await rawGet(env, "venue/byMyLeague"))) {
      out[String(v.id)] = {
        name: str(v.name),
        street: str(v.street),
        zip: str(v.zip),
        city: str(v.city),
        lat: num(v.lat),
        lng: num(v.lng),
      };
    }
    return out;
  });
}
