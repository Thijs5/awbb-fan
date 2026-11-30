// Records a small, sanitized snapshot of real AWBB data into fixtures/ for the e2e tests.
// Usage: npm run fixtures:record
import { mkdir, writeFile } from "node:fs/promises";
import { fixtureKey } from "./fixture-key.mjs";

const ORIGIN = "https://www.awbb.be";
const IMG = "https://gestion.awbb.be/lms_league_ws/public/img/";
const UA = "awbb-fan/1.0 (fixture recorder)";
const SEASON = 75;
const CLUBS = [1223, 1282]; // CRBB The Runners, RBC Auderghem
const SERIES = [6291, 6576]; // P3 Dames A (Bxl-BW), P1 Hommes (Liège)
const TEAM = 51626;

const html = await (await fetch(ORIGIN + "/competitions-awbb/", { headers: { "User-Agent": UA } })).text();
const nonce = html.match(/"rest_nonce":"([A-Za-z0-9]+)"/)[1];

const pick = (o, keys) => Object.fromEntries(keys.filter((k) => k in o).map((k) => [k, o[k]]));
const GAME_DROP = ["home_team_pin", "away_team_pin", "code", "fees", "expenses_travel", "access", "scoresheet_summary_id"];
const sanitizers = {
  "club/byMyLeague": (c) => ({
    ...pick(c, ["id", "name", "short_name", "reference", "logo_img_url", "city", "province"]),
    organizations_array: (c.organizations_array ?? []).map((o) => pick(o, ["id", "name", "short_name"])),
  }),
  "venue/byMyLeague": (v) => pick(v, ["id", "name", "short_name", "street", "zip", "city", "lat", "lng"]),
  "game/byMyLeague": (g) => Object.fromEntries(Object.entries(g).filter(([k]) => !GAME_DROP.includes(k))),
};

const logos = new Set();
await mkdir("fixtures/img", { recursive: true });

async function record(path, params = {}) {
  const url = new URL(ORIGIN + "/wp-json/bpleagues/v1/proxy");
  url.searchParams.set("_path", path);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  const res = await fetch(url, { headers: { "User-Agent": UA, "X-WP-Nonce": nonce } });
  if (!res.ok) throw new Error(`${path} -> ${res.status}`);
  let data = await res.json();
  const s = sanitizers[path];
  if (s && Array.isArray(data.elements)) data = { ...data, elements: data.elements.map(s) };
  if (path.startsWith("serie/") && data.data) data = { data: data.data }; // drop form structure
  for (const e of data.elements ?? []) {
    for (const k of ["home_club_logo_img_url", "away_club_logo_img_url", "club_logo_img_url"]) if (e[k]) logos.add(e[k]);
  }
  await writeFile("fixtures/" + fixtureKey(path, params), JSON.stringify(data));
  console.log("recorded", path, params);
  return data;
}

await record("season/byMyLeague");
await record("organization/byMyLeague");
const clubs = await record("club/byMyLeague", { club_status_id: 1 });
await record("serie/byMyLeague", { season_id: SEASON });
await record("venue/byMyLeague");
for (const club of CLUBS) await record("game/byMyLeague", { club_id: club, season_id: SEASON });
const teams = new Set([TEAM]);
for (const id of SERIES) {
  await record(`serie/${id}`);
  const ranking = await record("ranking/byMyLeague", { serie_id: id });
  if (id === SERIES[0]) for (const r of ranking.elements) teams.add(r.team_id);
  await record("game/byMyLeague", { serie_id: id });
}
// every team of the first series, so the e2e tests can click through to any of them
for (const team of teams) await record("game/byMyLeague", { team_id: team, season_id: SEASON });
for (const club of CLUBS) logos.add(clubs.elements.find((c) => c.id === club)?.logo_img_url);

for (const p of logos) {
  if (!p) continue;
  const rel = p.replace(/^\/+/, "");
  const res = await fetch(IMG + rel, { headers: { "User-Agent": UA } });
  if (!res.ok || !(res.headers.get("content-type") ?? "").startsWith("image/")) continue;
  const file = "fixtures/img/" + rel.replace(/\//g, "__");
  await writeFile(file, Buffer.from(await res.arrayBuffer()));
}
console.log("logos:", logos.size);
