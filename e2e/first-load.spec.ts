import { CLUB, TEAM, expect, isDesktop, shot, test } from "./helpers";

const FLEMISH_CLUB = "BVBL1049"; // Orly Hasselt

function gate() {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => (release = resolve));
  return { pending, release };
}

test("favourite schedules report actual progress and show available games while the rest load", async ({ page }, info) => {
  await page.addInitScript(({ teamId, clubId, flemishClub }) => {
    localStorage.setItem("favouriteClubs", JSON.stringify([flemishClub]));
    localStorage.setItem("favouriteTeams", JSON.stringify([{ seasonId: 75, teamId, clubId, label: "P3D CRBB The Runners B" }]));
  }, { teamId: TEAM, clubId: CLUB, flemishClub: FLEMISH_CLUB });

  const directory = gate();
  const season = gate();
  const clubSchedule = gate();
  await page.route("**/api/clubs", async (route) => {
    await directory.pending;
    await route.continue();
  });
  await page.route("**/api/meta", async (route) => {
    await season.pending;
    await route.continue();
  });
  await page.route(`**/api/clubs/${FLEMISH_CLUB}`, async (route) => {
    await clubSchedule.pending;
    await route.continue();
  });
  const started = page.waitForRequest(`**/api/clubs/${FLEMISH_CLUB}`);

  try {
    await page.goto("/");
    // The VBL club schedule starts without waiting for the club directory or the season check.
    await started;
    const week = page.getByRole("region", { name: "Matchs", exact: true });
    const progress = week.getByRole("progressbar");
    await expect(progress).toHaveAccessibleName("Recherche des calendriers de vos favoris…");
    await expect(progress).not.toHaveAttribute("value");
    await expect(page.locator(".loading-track")).toHaveCount(1);
    await expect(week.getByTestId("game")).toHaveCount(0);
    if (isDesktop(info)) await week.getByRole("button", { name: "Semaine suivante" }).hover();
    await shot(page, info, "first-load-preparing", { fullPage: false });

    directory.release();
    season.release();
    await expect(progress).toHaveAccessibleName("Chargement des calendriers");
    await expect(week.getByText("1 / 2", { exact: true })).toBeVisible();
    await expect(progress).toHaveAttribute("value", "1");
    await expect(progress).toHaveAttribute("max", "2");
    const availableGame = week.getByTestId("game").filter({ hasText: "CRBB The Runners B" });
    await expect(availableGame).toBeVisible();
    if (isDesktop(info)) await availableGame.hover();
    await shot(page, info, "first-load-partial-games", { fullPage: false });

    clubSchedule.release();
    await expect(progress).toHaveCount(0);
    await expect(availableGame).toBeVisible();
    await expect(week.getByTestId("game").filter({ hasText: "Orly Hasselt" }).first()).toBeVisible();
  } finally {
    directory.release();
    season.release();
    clubSchedule.release();
  }
});
