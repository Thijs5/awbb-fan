import type { ClubDetail, Meta, SeriesDetail } from "../shared/types";
import {
  type Env,
  UpstreamError,
  currentSeasonId,
  getClubGames,
  getClubs,
  getOrganizations,
  getSeasons,
  getSeries,
  getSeriesGames,
  getSeriesList,
  getStandings,
  getTeamGames,
  getVenues,
} from "./awbb";
import { buildCalendar, parseLang } from "./ics";

const json = (data: unknown, maxAge: number, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": status === 200 ? `public, max-age=${maxAge}` : "no-store",
    },
  });

const notFound = () => json({ error: "not_found" }, 0, 404);

const ID = /^\d{1,9}$/;

async function seasonParam(url: URL, env: Env, ctx: ExecutionContext): Promise<number> {
  const s = url.searchParams.get("season");
  return s && ID.test(s) ? Number(s) : currentSeasonId(env, ctx);
}

async function handleApi(url: URL, env: Env, ctx: ExecutionContext): Promise<Response> {
  const parts = url.pathname.replace(/^\/api\/?/, "").split("/").filter(Boolean);

  if (parts[0] === "meta" && parts.length === 1) {
    const [seasons, organizations] = await Promise.all([getSeasons(env, ctx), getOrganizations(env, ctx)]);
    return json({ seasons, organizations } satisfies Meta, 3600);
  }

  if (parts[0] === "clubs") {
    if (parts.length === 1) return json(await getClubs(env, ctx), 3600);
    if (parts.length === 2 && ID.test(parts[1])) {
      const id = Number(parts[1]);
      const [clubs, season] = await Promise.all([getClubs(env, ctx), seasonParam(url, env, ctx)]);
      const club = clubs.find((c) => c.id === id);
      if (!club) return notFound();
      const games = await getClubGames(env, ctx, id, season);
      return json({ club, games } satisfies ClubDetail, 120);
    }
  }

  if (parts[0] === "series") {
    if (parts.length === 1) return json(await getSeriesList(env, ctx, await seasonParam(url, env, ctx)), 3600);
    if (parts.length === 2 && ID.test(parts[1])) {
      const id = Number(parts[1]);
      const series = await getSeries(env, ctx, id);
      const [standings, games] = await Promise.all([
        series.hasRanking ? getStandings(env, ctx, id) : Promise.resolve([]),
        getSeriesGames(env, ctx, id),
      ]);
      return json({ series, standings, games } satisfies SeriesDetail, 120);
    }
  }

  return notFound();
}

async function handleIcs(url: URL, env: Env, ctx: ExecutionContext): Promise<Response> {
  const m = url.pathname.match(/^\/ics\/(club|team)\/(\d{1,9})\.ics$/);
  if (!m) return new Response("Not found", { status: 404 });
  const [, kind, rawId] = m;
  const id = Number(rawId);
  const lang = parseLang(url.searchParams.get("lang"));
  const season = await seasonParam(url, env, ctx);

  let name: string;
  let games;
  if (kind === "club") {
    const clubs = await getClubs(env, ctx);
    const club = clubs.find((c) => c.id === id);
    if (!club) return new Response("Unknown club", { status: 404 });
    name = club.name;
    games = await getClubGames(env, ctx, id, season);
    // Optional ?teams=1,2 restricts a club feed to some of its teams.
    const teams = (url.searchParams.get("teams") ?? "").split(",").filter((t) => ID.test(t)).map(Number);
    if (teams.length) games = games.filter((g) => teams.includes(g.home.teamId) || teams.includes(g.away.teamId));
  } else {
    games = await getTeamGames(env, ctx, id, season);
    const g = games[0];
    if (!g) return new Response("Unknown team or no games this season", { status: 404 });
    name = g.home.teamId === id ? g.home.team : g.away.team;
  }

  const venues = await getVenues(env, ctx).catch(() => ({}));
  const body = buildCalendar({ name, games, venues, lang, url: url.toString() });
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `inline; filename="awbb-${kind}-${id}.ics"`,
      "Cache-Control": "public, max-age=900",
    },
  });
}

async function handleImg(request: Request, url: URL, env: Env, ctx: ExecutionContext): Promise<Response> {
  const path = url.pathname.replace(/^\/img\//, "");
  if (!/^uploads\d*\/[\w./%-]+\.(png|jpe?g|gif|webp|svg)$/i.test(path) || path.includes("..")) {
    return new Response("Not found", { status: 404 });
  }
  const cache = caches.default;
  const hit = await cache.match(request);
  if (hit) return hit;
  const source = `${env.AWBB_IMG_ORIGIN}/${path}`;
  // Logos are shown at most 48px wide; 2x for retina. Without a resizer the original is passed through.
  const fetchUrl = env.IMG_RESIZER
    ? `${env.IMG_RESIZER}?url=${encodeURIComponent(source)}&w=96&h=96&fit=contain&output=webp&default=1`
    : source;
  const upstream = await fetch(fetchUrl, { headers: { "User-Agent": "awbb-fan/1.0" } });
  const type = upstream.headers.get("Content-Type") ?? "";
  if (!upstream.ok || !type.startsWith("image/")) return new Response("Not found", { status: 404 });
  const res = new Response(upstream.body, {
    headers: {
      "Content-Type": type,
      "Cache-Control": "public, max-age=604800",
      "X-Content-Type-Options": "nosniff",
      ...(type.includes("svg") ? { "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'" } : {}),
    },
  });
  ctx.waitUntil(cache.put(request, res.clone()));
  return res;
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const url = new URL(request.url);
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405 });
    }
    try {
      if (url.pathname.startsWith("/api/")) return await handleApi(url, env, ctx);
      if (url.pathname.startsWith("/ics/")) return await handleIcs(url, env, ctx);
      if (url.pathname.startsWith("/img/")) return await handleImg(request, url, env, ctx);
      return env.ASSETS.fetch(request);
    } catch (err) {
      const status = err instanceof UpstreamError ? err.status : 500;
      console.error("request failed", url.pathname, err);
      if (url.pathname.startsWith("/ics/")) return new Response("Temporarily unavailable", { status: 503 });
      return json({ error: status === 404 ? "not_found" : "upstream_unavailable" }, 0, status === 404 ? 404 : 503);
    }
  },
} satisfies ExportedHandler<Env>;
