import { html, type TemplateResult } from "lit";
import { belgianToday } from "../format";
import { setTitle } from "../router";
import { t } from "../store";
import { teamResultList, teamUpcomingSchedule } from "../team-games";
import {
  awaitData, chips, clubHeading, clubRowLink, emptyState, favouriteAction, gameCard, gameList, icons, kit,
  linkedRow, logo, matchupStats, multiChips, offlineNote, searchField, segmented, standingsView, viewSwitcher,
} from "../templates";
import { AppElement } from "./base";
import { auderghem, games, runners, seriesId, standings } from "./component-examples";
import "./calendar-feed";
import "./settings-picker";
import "./components-page.css";

const colours = ["bg", "surface", "ink", "muted", "accent", "win", "loss", "warn-bg"];
const leagues = [{ value: "Bxl-BW", label: "Bxl-BW" }, { value: "Liège", label: "Liège" }];

function section(id: string, title: string, examples: TemplateResult) {
  return html`<section class="component-section" aria-labelledby=${id}>
    <h2 class="group-title" id=${id}>${title}</h2>
    ${examples}
  </section>`;
}

export class ComponentsPage extends AppElement {
  static properties = {
    query: { state: true },
    league: { state: true },
    selected: { state: true },
    view: { state: true },
    showStats: { state: true },
    showWorst: { state: true },
    favourite: { state: true },
    savedTeam: { state: true },
    limit: { state: true },
    grouped: { state: true },
    retrySucceeded: { state: true },
  };

  private query = "";
  private league: string | null = null;
  private selected: string[] = ["Bxl-BW"];
  private view: "results" | "upcoming" = "results";
  private showStats = false;
  private showWorst = false;
  private favourite = false;
  private savedTeam = false;
  private limit = 2;
  private grouped = false;
  private retrySucceeded = false;

  render() {
    setTitle(t("componentGallery"));
    const today = belgianToday();
    const focus = { teamId: standings[0].teamId };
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
          ${kit("Bleu / Blanc")}
          ${Object.values(icons).map((icon) => icon())}
        </div>
      `)}

      ${section("controls", t("componentControls"), html`
        ${searchField(this.query, t("searchClub"), (value) => (this.query = value))}
        ${chips(t("league"), this.league, [{ value: null, label: t("allProvinces") }, ...leagues], (value) => (this.league = value))}
        ${multiChips(t("clubs"), t("allProvinces"), this.selected, leagues, (value) => (this.selected = value))}
        ${segmented("gallery-views", t("games"), this.view, [
          { value: "results", label: t("results") },
          { value: "upcoming", label: t("upcoming") },
        ], (value) => (this.view = value), html`<div class="day-games">${gameCard(games[this.view === "upcoming" ? 1 : 0])}</div>`)}
        <div class="component-inline">
          <span>${t("achievementView")}</span>
          ${viewSwitcher(t("achievementView"), this.showWorst, [
            { value: false, label: t("achievementHighs") },
            { value: true, label: t("achievementLows") },
          ], (value) => (this.showWorst = value))}
        </div>
        ${favouriteAction(this.favourite, () => (this.favourite = !this.favourite))}
        <div class="component-settings"><span>${t("settings")}</span><settings-picker></settings-picker></div>
      `)}

      ${section("directory", t("componentDirectory"), html`
        ${clubHeading(runners, html`<h3>${runners.name}</h3>`, html`<p class="muted">${runners.city}</p>`)}
        <ul class="list">
          <li>${clubRowLink(runners, "component-club-row")}</li>
          <li>${linkedRow({ href: `/series/${seriesId}`, title: "P3 Dames A", subtitle: runners.league, compact: true })}</li>
        </ul>
      `)}
      ${section("team-favourite", t("team"), html`${favouriteAction(this.savedTeam, () => (this.savedTeam = !this.savedTeam), "team")}`)}

      ${section("game-cards", t("games"), html`
        ${gameList({ games, focus, order: "asc", empty: t("noGames"), limit: this.limit, onMore: () => (this.limit = games.length) })}
      `)}
      ${section("recent-form", t("formRecent"), html`
        ${gameList({ games: games.slice(1, 2), pool: games, standings, focus,
          order: "asc", empty: t("noUpcoming"), limit: 1, onMore: () => {} })}
      `)}
      ${section("compact-results", t("results"), html`
        ${teamResultList([games[0], games[2]], focus.teamId, today, games.length, () => {})}
      `)}
      ${section("team-schedule", t("upcoming"), html`
        ${teamUpcomingSchedule({
          games: games.slice(1), pool: games, teamId: focus.teamId, grouped: this.grouped,
          seriesForms: new Map([[seriesId, Object.fromEntries(standings.map((row) => [row.teamId, row.form]))]]),
          onToggle: () => (this.grouped = !this.grouped), limit: games.length, onMore: () => {},
        })}
      `)}
      ${section("head-to-head-example", t("headToHead"), html`<div class="day-games">${gameCard(games[0], { showOutcomes: true })}</div>`)}
      ${section("standings", t("standings"), standingsView(standings, games, seriesId, focus, this.showStats, (value) => (this.showStats = value)))}
      ${matchupStats(games[1], games)}
      ${section("calendar", t("componentCalendars"), html`
        <calendar-feed .path=${`/ics/series/${seriesId}.ics`} .note=${t("calendarTextSeries")}></calendar-feed>
        <calendar-feed .path=${`/ics/club/${auderghem.id}.ics`}></calendar-feed>
      `)}
      ${section("states", t("componentStates"), html`
        ${offlineNote(Date.parse("2026-11-30T09:00:00Z"))}
        ${awaitData({ state: "loading" }, () => "")}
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
