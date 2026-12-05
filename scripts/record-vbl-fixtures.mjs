// Records a small, sanitized snapshot of Basketbal Vlaanderen data into fixtures/vbl/
// for the e2e tests, plus AWBB's copy of the national series it covers (to test the
// links between both sources, ADR 0011).
// Usage: npm run fixtures:record:vbl
import { mkdir, writeFile } from "node:fs/promises";
import { fixtureKey, vblFixtureKey } from "./fixture-key.mjs";

const VBL = "https://vblcb.wisseq.eu/VBLCB_WebService/data";
const AWBB = "https://www.awbb.be";
const UA = "BBS-Belgium-Basket-Scores/1.0 (fixture recorder)";
const CLUB = "BVBL1049"; // Orly Hasselt
const TEAM = "BVBL1049HSE  1"; // Orly Hasselt HSE A
const LEUVEN = "BVBL1125";
const LEUVEN_GAMES = new Set(["BVBL26279160RBHSE21AcA", "BVBL26279170ING1231BCH", "BVBL26279100BLAJ160402"]);
const LEUVEN_TEAMS = new Set(["BVBL1125G12  1", "BVBL1125G14  1", "BVBL1125J16  1"]);
const WHEELCHAIR_TOURNAMENT = "BVBL26279160RBHSE21A";
const PROVINCIAL = "BVBL26279120LIHSE21A"; // 2e Prov. Heren Limburg
const NATIONAL = "BVBL26279180NAHSE21A"; // Top Division Men 2 A
const AWBB_NATIONAL = 6340; // AWBB's TDM2 A
const AWBB_CLUB = 263089; // CEP Fleurus, plays TDM2 A

const pick = (o, keys) => Object.fromEntries(keys.filter((k) => k in o).map((k) => [k, o[k]]));
// Only what the mapper reads: club details also carry board members' personal data, games carry referees.
const GAME = ["guid", "wedID", "tTGUID", "tTNaam", "tUGUID", "tUNaam", "datumString", "beginTijd", "gespeeld", "uitslag", "accGUID", "accNaam", "pouleGUID", "pouleNaam"];
const sanitize = {
  OrgList: (list) => list.map((o) => pick(o, ["guid", "naam", "plaats", "regioNaam", "stamNr"])),
  OrgDetailByGuid: (list) => list.map((d) => ({
    ...pick(d, ["guid", "naam"]),
    teams: (d.teams ?? []).map((t) => ({ ...pick(t, ["guid", "naam", "categorie"]), poules: (t.poules ?? []).map((p) => pick(p, ["guid", "naam"])) })),
    accomms: (d.accomms ?? []).map((a) => ({ ...pick(a, ["guid", "naam"]), adres: pick(a.adres ?? {}, ["straat", "huisNr", "huisNrToev", "postcode", "plaats"]) })),
  })),
  pouleByGuid: (list) => list.map((p) => ({
    ...pick(p, ["guid", "naam"]),
    teams: (p.teams ?? []).map((t) => pick(t, ["guid", "naam", "rangNr", "wedAant", "wedPunt", "ptVoor", "ptTegen", "wedWinst", "wedGelijk", "wedVerloren", "wedNOKD"])),
  })),
  games: (list) => list.map((g) => pick(g, GAME)),
};

await mkdir("fixtures/vbl", { recursive: true });

async function vbl(endpoint, params, clean = sanitize[endpoint] ?? sanitize.games) {
  const url = `${VBL}/${endpoint}?${new URLSearchParams(params)}`;
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`${endpoint} -> ${res.status}`);
  const data = clean(await res.json());
  await writeFile("fixtures/vbl/" + vblFixtureKey(endpoint, params), JSON.stringify(data));
  console.log("recorded", endpoint, params);
  await new Promise((r) => setTimeout(r, 250));
  return data;
}

const clubOf = (teamGuid) => teamGuid.match(/^BVBL\d+/)[0];
const provincial = await vbl("pouleMatchesByGuid", { issguid: PROVINCIAL });
const national = await vbl("pouleMatchesByGuid", { issguid: NATIONAL });
await vbl("pouleByGuid", { pouleguid: PROVINCIAL });
await vbl("pouleByGuid", { pouleguid: NATIONAL });
await vbl("OrgMatchesByGuid", { issguid: CLUB });
await vbl("TeamMatchesByGuid", { teamguid: TEAM });
await vbl("OrgMatchesByGuid", { issguid: LEUVEN }, (list) => sanitize.games(list.filter((g) => LEUVEN_GAMES.has(g.guid))));
await vbl("pouleMatchesByGuid", { issguid: WHEELCHAIR_TOURNAMENT }, (list) => sanitize.games(list.filter((g) => LEUVEN_GAMES.has(g.guid))));

// Keep the club list small so the competition index can finish during setup.
const clubs = new Set([CLUB, LEUVEN, ...[...provincial, ...national].flatMap((g) => [clubOf(g.tTGUID), clubOf(g.tUGUID)])]);
await vbl("OrgList", { p: 1 }, (list) => sanitize.OrgList(list.filter((o) => clubs.has(o.guid))));
for (const club of clubs) {
  if (club === LEUVEN) {
    // Keep the teams used by the weekly view, including one with no recorded fixtures.
    // The wheelchair team from the September match is absent from VBL's roster.
    await vbl("OrgDetailByGuid", { issguid: club }, (list) => sanitize.OrgDetailByGuid(list).map((org) => ({
      ...org,
      teams: org.teams.filter((team) => LEUVEN_TEAMS.has(team.guid)),
    })));
  } else {
    await vbl("OrgDetailByGuid", { issguid: club });
  }
}

// One club logo (the other clubs then show how a missing logo falls back to initials).
await mkdir("fixtures/img/vbl", { recursive: true });
const logo = await fetch(`https://vblapi1.wisseq.eu/vbldataOrgLogo/${CLUB}.jpg`, { headers: { "User-Agent": UA } });
await writeFile(`fixtures/img/vbl/${CLUB}.jpg`, Buffer.from(await logo.arrayBuffer()));

// AWBB's copy of the national series, and a Walloon club that plays it.
const html = await (await fetch(AWBB + "/competitions-awbb/", { headers: { "User-Agent": UA } })).text();
const nonce = html.match(/"rest_nonce":"([A-Za-z0-9]+)"/)[1];
const DROP = ["home_team_pin", "away_team_pin", "code", "fees", "expenses_travel", "access", "scoresheet_summary_id", "scoresheet_url", "comment"];
async function awbbGames(params) {
  const url = new URL(AWBB + "/wp-json/bpleagues/v1/proxy");
  url.searchParams.set("_path", "game/byMyLeague");
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  const data = await (await fetch(url, { headers: { "User-Agent": UA, "X-WP-Nonce": nonce } })).json();
  data.elements = data.elements.map((g) => Object.fromEntries(Object.entries(g).filter(([k]) => !DROP.includes(k))));
  await writeFile("fixtures/" + fixtureKey("game/byMyLeague", params), JSON.stringify(data));
  console.log("recorded AWBB games", params);
}
await awbbGames({ serie_id: AWBB_NATIONAL });
await awbbGames({ club_id: AWBB_CLUB, season_id: 75 });
console.log("recorded", clubs.size, "VBL clubs");
