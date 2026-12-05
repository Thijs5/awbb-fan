import { html, nothing, type TemplateResult } from "lit";
import { directionsUrl } from "../../shared/games";
import { chosenCompetitions, competitionFilter } from "../club-teams";
import { addDays, belgianToday, isWeekStart, mondayOf } from "../format";
import { appPath } from "../paths";
import { getParam, setParam, setTitle, visibleLimit } from "../router";
import { defaultFavouriteSettings, t, type FavouriteSettings } from "../store";
import { filteredTeamLink, teamResultList, teamUpcomingSchedule } from "../team-games";
import {
  addFavouritesLink, awaitData, chips, clubHeading, clubRowLink, clubRowSubtitle, emptyState, favouriteSettingsControl, favouriteToggle,
  gameCard, gameList, icons, kit, kitSwatches, linkedRow, loadingProgress, logo, matchupStats, multiChips, rowWithAction,
  savedDataNotice, searchField, segmented, shareMatchButton, standingsView, viewSwitcher, weekNavigation,
} from "../templates";
import { AppElement } from "./base";
import { auderghem, games, runners, seriesId, standings } from "./component-examples";
import "./calendar-feed";
import "./copy-button";
import "./settings-picker";
import "./components-page.css";

const colours = ["bg", "surface", "ink", "muted", "accent", "win", "loss", "warn-bg"];
const competitions = [
  { id: 1, name: "2e Prov. Heren Limburg", games: 24 },
  { id: 2, name: "Beker van Limburg Heren 1/16 Finale Provinciaal", games: 1 },
  { id: 3, name: "Amicaux Seniors", games: 1 },
];
const leagues = [{ value: "Bxl-BW", label: "Bxl-BW" }, { value: "Liège", label: "Liège" }];

function section(id: string, title: string, examples: TemplateResult) {
  return html`<section class="component-section" aria-labelledby=${id}>
    <h2 class="group-title" id=${id}>${title}</h2>
    ${examples}
  </section>`;
}

export class ComponentsPage extends AppElement {
  static properties = {
    favourite: { state: true },
    savedTeam: { state: true },
    demoSavedClub: { state: true },
    demoFavouriteSettings: { state: true },
    retrySucceeded: { state: true },
  };

  private favourite = false;
  private savedTeam = false;
  private demoSavedClub = true;
  private demoFavouriteSettings: Readonly<FavouriteSettings> = defaultFavouriteSettings;
  private retrySucceeded = false;

  render() {
    setTitle(t("componentGallery"));
    const query = getParam("q") ?? "";
    const wanted = getParam("league");
    const league = leagues.find(({ value }) => value === wanted)?.value ?? null;
    const multi = getParam("leagues");
    const selectedLeagues = leagues.map(({ value }) => value).filter((value) => multi?.split(",").includes(value));
    const selected = multi === "all" || selectedLeagues.length ? selectedLeagues : ["Bxl-BW"];
    const view = getParam("view") === "upcoming" ? "upcoming" : "results";
    const showStats = getParam("table") === "stats";
    const showWorst = getParam("demoAchievements") === "worst";
    const grouped = getParam("layout") === "grouped";
    const today = belgianToday();
    const currentWeek = mondayOf(today);
    const wantedWeek = getParam("demoWeek");
    const week = isWeekStart(wantedWeek) ? wantedWeek : currentWeek;
    const focus = { teamId: standings[0].teamId };
    const exampleTeam = games[0].away;
    const demoName = this.demoFavouriteSettings.alias || runners.name;
    const seriesForms = new Map([[seriesId, Object.fromEntries(standings.map((row) => [row.teamId, row.form]))]]);
    const formFixture = {
      ...games[1], away: { ...games[1].away, team: "RBC Auderghem Saint-Julien Seniors A" },
    };
    return html`<div class="page component-gallery">
      <header>
        <h1 class="page-title">${t("componentGallery")}</h1>
        <p class="muted">${t("componentExamples")}</p>
      </header>

      ${section("foundations", t("componentFoundations"), html`
        <ul class="component-swatches">
          ${colours.map((name) => html`<li><span style=${`background: var(--${name})`}></span><code>--${name}</code></li>`)}
        </ul>
        <div class="component-inline">
          ${logo(runners.id, runners.logo, runners.name, 36)}
          ${logo(null, null, "AWBB", 36)}
          ${kit("Bleu / Blanc")} ${kitSwatches("Bleu", "Bleu")} ${kitSwatches("Bleu / Blanc", "Noir")}
          ${Object.values(icons).map((icon) => icon())}
        </div>
      `)}

      ${section("controls", t("componentControls"), html`
        ${searchField(query, t("searchClub"), (value) => setParam("q", value, { replace: true }))}
        <div class="component-inline">${addFavouritesLink()} ${addFavouritesLink(true)}</div>
        <div class="fact-reference">
          <span>BW111037</span>
          <copy-button .value=${"BW111037"} .label=${t("copyGameNo")} .copiedLabel=${t("gameNoCopied")} .iconOnly=${true}></copy-button>
        </div>
        ${shareMatchButton(new URL(appPath(`/match/${seriesId}/${games[1].id}`), location.origin).href, directionsUrl(games[1]))}
        ${chips(t("league"), league, [{ value: null, label: t("allProvinces") }, ...leagues], (value) => setParam("league", value))}
        ${multiChips(t("clubs"), t("allProvinces"), selected, leagues, (value) =>
          setParam("leagues", value.length === 1 && value[0] === "Bxl-BW" ? null : value.join(",") || "all"))}
        ${multiChips(t("team"), t("allTeams"), getParam("demoTeam") === "1" ? [1] : [], [{
          value: 1,
          label: "P3D B",
          action: favouriteToggle(this.savedTeam, () => (this.savedTeam = !this.savedTeam), "team", { chip: "P3D B" }),
        }], (value) => setParam("demoTeam", value.length ? "1" : null))}
        ${competitionFilter(competitions, chosenCompetitions(competitions, getParam("series")))}
        ${segmented("gallery-views", t("games"), view, [
          { value: "results", label: t("results") },
          { value: "upcoming", label: t("upcoming") },
        ], (value) => setParam("view", value === "upcoming" ? value : null), html`<div class="day-games">${gameCard(games[view === "upcoming" ? 1 : 0])}</div>`)}
        <div class="component-inline">
          <span>${t("achievementView")}</span>
          ${viewSwitcher(t("achievementView"), showWorst, [
            { value: false, label: t("achievementHighs") },
            { value: true, label: t("achievementLows") },
          ], (value) => setParam("demoAchievements", value ? "worst" : null))}
        </div>
        <div class="component-settings"><span>${t("settings")}</span><settings-picker></settings-picker></div>
      `)}

      ${section("directory", t("componentDirectory"), html`
        ${clubHeading(runners, html`<h3>${runners.name}</h3>`, html`<p class="muted">${runners.city}</p>`, favouriteToggle(this.favourite, () => (this.favourite = !this.favourite)))}
        <ul class="list">
          <li>${clubRowLink(runners, "component-club-row")}</li>
          <li>${linkedRow({
            href: `/team/${exampleTeam.teamId}`, title: exampleTeam.teamFull || exampleTeam.team,
            subtitle: clubRowSubtitle(runners),
            leading: logo(exampleTeam.clubId, null, exampleTeam.team, 36),
          })}</li>
          <li>${linkedRow({ href: `/series/${seriesId}`, title: "P3 Dames A", subtitle: runners.league, compact: true })}</li>
        </ul>
      `)}
      ${section("team-favourite", t("team"), html`${favouriteToggle(this.savedTeam, () => (this.savedTeam = !this.savedTeam), "team")}`)}
      ${section("favourite-settings", t("favouriteSettings"), html`<ul class="list">
        <li>${rowWithAction(
          linkedRow({
            href: `/club/${runners.id}`, title: demoName, subtitle: clubRowSubtitle(runners),
            status: this.demoFavouriteSettings.includeGames ? undefined : t("favouriteGamesOff"),
            leading: logo(runners.id, runners.logo, demoName, 36), trailing: nothing,
          }),
          ...this.demoSavedClub ? [favouriteSettingsControl("demo-favourite-settings", runners.name, demoName, this.demoFavouriteSettings,
            (settings) => (this.demoFavouriteSettings = settings))] : [],
          favouriteToggle(this.demoSavedClub, () => {
            this.demoSavedClub = !this.demoSavedClub;
            this.demoFavouriteSettings = defaultFavouriteSettings;
          }, "club", { name: demoName }),
        )}</li>
      </ul>`)}

      ${section("game-cards", t("games"), html`
        ${gameList({ games, focus, order: "asc", empty: t("noGames"), limit: visibleLimit(2), onMore: () => setParam("limit", String(games.length)) })}
      `)}
      ${section("week-navigation", t("gameWeek"), html`
        ${weekNavigation(week, currentWeek, (start) => setParam("demoWeek", start === currentWeek ? null : start))}
        ${gameList({
          games: week === currentWeek ? [{ ...games[0], date: addDays(week, 2) }, { ...games[1], date: addDays(week, 5) }] : [],
          focus: { clubIds: [auderghem.id], teamIds: [focus.teamId] }, seriesForms, order: "asc", empty: t("noFavouriteGames"), showFinal: true,
        })}
      `)}
      ${section("recent-form", t("formRecent"), html`
        ${gameList({ games: [formFixture], standings, focus, order: "asc", empty: t("noUpcoming") })}
      `)}
      ${section("compact-results", t("results"), html`
        ${teamResultList([games[0], games[2]], focus.teamId, today, games.length, () => {})}
      `)}
      ${section("team-schedule", t("upcoming"), html`
        ${teamUpcomingSchedule({
          games: games.slice(1), teamId: focus.teamId, grouped,
          teamLink: filteredTeamLink(exampleTeam.teamId, "P3D B"),
          seriesForms,
          onToggle: () => setParam("layout", grouped ? null : "grouped"), limit: games.length, onMore: () => {},
        })}
      `)}
      ${section("head-to-head-example", t("headToHead"), html`<div class="day-games">${gameCard(games[0], { showSeries: false, dateInCard: true })}</div>`)}
      ${section("standings", t("standings"), standingsView(standings, games, seriesId, focus, showStats, (value) => setParam("table", value ? "stats" : null)))}
      ${matchupStats(games[1], games)}
      ${section("calendar", t("componentCalendars"), html`
        <calendar-feed .path=${`/ics/series/${seriesId}.ics`} .note=${t("calendarTextSeries")}></calendar-feed>
        <calendar-feed .optionsParam=${"clubCalendar"} .path=${`/ics/club/${auderghem.id}.ics`}></calendar-feed>
        <calendar-feed .optionsParam=${"gameCalendar"} .path=${`/ics/game/${seriesId}/${games[1].id}.ics`}
          .feedName=${`${games[1].home.team} – ${games[1].away.team}`} .description=${t("calendarTextGame")}></calendar-feed>
      `)}
      ${section("states", t("componentStates"), html`
        ${savedDataNotice(false, Date.parse("2026-11-30T09:00:00Z"))}
        ${savedDataNotice(true)}
        ${awaitData({ state: "loading" }, () => "")}
        ${loadingProgress(t("preparingFavouriteSchedules"))}
        ${loadingProgress(t("loadingFavouriteSchedules", { done: "2", total: "3" }), { done: 2, total: 3 })}
        ${emptyState(t("noClubs"))}
        ${awaitData({ state: "error", notFound: true, retry: () => {} }, () => "")}
        ${awaitData(
          this.retrySucceeded
            ? { state: "ready", data: auderghem }
            : { state: "error", notFound: false, retry: () => (this.retrySucceeded = true) },
          (club) => html`<ul class="list"><li>${clubRowLink(club, "component-retry-result")}</li></ul>`,
        )}
      `)}
    </div>`;
  }
}

customElements.define("components-page", ComponentsPage);
