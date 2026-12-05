import type { TeamDetail } from "../shared/types";
import { expect, isDesktop, shot, test } from "./helpers";

const LEUVEN = "BVBL1125";
const WHEELCHAIR = "BVBL1125ROL__3"; // in a club match, absent from its VBL roster
const U12 = "BVBL1125G12__1";
const U14 = "BVBL1125G14__1"; // listed in the fixture roster, with no fixture recorded
const U16 = "BVBL1125J16__1";

test("VBL team links resolve from the shared club programme, including teams missing from the roster", async ({ page, request }, info) => {
  const orphan = await request.get(`/api/teams/${WHEELCHAIR}`);
  expect(orphan.ok()).toBe(true);
  const detail = await orphan.json() as TeamDetail;
  expect(detail.team).toMatchObject({ id: WHEELCHAIR, clubId: LEUVEN });
  expect(detail.games.map((game) => game.id)).toEqual(["BVBL26279160RBHSE21AcA"]);
  expect(detail.games[0]).toMatchObject({ status: "played", home: { score: 43 }, away: { score: 42 } });
  expect((await request.get(`/api/teams/${U12}`)).status()).toBe(200);
  expect((await request.get(`/api/teams/${U16}`)).status()).toBe(200);
  expect((await request.get(`/api/teams/${LEUVEN}ZZFAKE1`)).status()).toBe(404);
  if (process.env.FIXTURE_URL) {
    const calls = await (await request.get(`${process.env.FIXTURE_URL}/__stats`)).json() as Record<string, number>;
    expect(calls[`/vbl/OrgMatchesByGuid?issguid=${LEUVEN}`] ?? 0).toBeLessThanOrEqual(1);
    for (const id of [WHEELCHAIR, U12, U16, `${LEUVEN}ZZFAKE1`]) {
      expect(calls[`/vbl/TeamMatchesByGuid?teamguid=${id.replaceAll("_", "+")}`] ?? 0).toBe(0);
    }
  }

  await page.goto(`/club/${LEUVEN}?view=teams`);
  const link = page.getByTestId("team-row").filter({ hasText: "ROL C" });
  await expect(link).toHaveAttribute("href", `/team/${WHEELCHAIR}`);
  if (isDesktop(info)) await link.hover();
  await shot(page, info, "72b-vbl-team-missing-from-roster-link");
  await link.click();
  await expect(page.getByRole("tab", { name: /Résultats/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("game")).toContainText("Orly Hasselt");
  await expect(page.getByTestId("game")).toContainText("42–43");
  await shot(page, info, "73c-vbl-team-missing-from-roster-results");
  await page.getByTestId("game").locator(".game-link .chevron").click();
  const home = page.getByTestId("scoreboard").locator(".board-home");
  const away = page.getByTestId("scoreboard").locator(".board-away");
  await expect(home).toContainText("Orly Hasselt");
  await expect(home.locator(".board-score")).toHaveText("43");
  await expect(away).toContainText("Leuven Bears");
  await expect(away.locator(".board-score")).toHaveText("42");
});

test("a rostered VBL team with no fixtures still has a page", async ({ page, request }, info) => {
  const response = await request.get(`/api/teams/${U14}`);
  expect(response.ok()).toBe(true);
  expect(await response.json()).toMatchObject({ team: { id: U14 }, games: [], series: [] });
  await page.goto(`/team/${U14}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("AB InBev Leuven Bears A");
  await expect(page.getByText("Pas de matchs à venir cette saison.")).toBeVisible();
  if (isDesktop(info)) await page.getByRole("tab", { name: /Résultats/ }).hover();
  await shot(page, info, "73d-vbl-team-no-fixtures");
});

test("favourite VBL teams explain gaps in the selected week", async ({ page }, info) => {
  await page.clock.setFixedTime(new Date("2026-12-05T22:24:00+01:00"));
  await page.addInitScript(({ clubId, ids }) => {
    localStorage.setItem("lang", "nl");
    localStorage.setItem("favouriteTeams", JSON.stringify(ids.map(([teamId, category]) => ({
      seasonId: 75, teamId, clubId, label: `${category} AB InBev Leuven Bears A`,
    }))));
  }, { clubId: LEUVEN, ids: [[U12, "G12"], [U14, "G14"], [U16, "J16"]] });
  await page.goto("/?week=2026-12-07");
  const favourite = (id: string) => page.locator(`[data-testid="favourite-team"][href="/team/${id}"]`);
  await expect(page.getByTestId("game")).toContainText("Nieuw Brabo Antwerpen");
  await expect(favourite(U12)).not.toContainText("Geen wedstrijd in deze week");
  await expect(favourite(U14)).toContainText("Geen wedstrijd in deze week");
  await expect(favourite(U16)).toContainText("Geen wedstrijd in deze week · Volgende op wo 16/12");
  if (isDesktop(info)) await favourite(U16).hover();
  await shot(page, info, "60-favourites-vbl-week-gaps");

  await page.getByRole("button", { name: "Volgende week", exact: true }).click();
  await expect(page.getByTestId("game")).toContainText("Koninklijke Sint-Niklase Condors");
  await expect(favourite(U16)).not.toContainText("Geen wedstrijd in deze week");
});
