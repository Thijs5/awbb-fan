import { appPath, idAttribute } from "../paths";
import { html, nothing } from "lit";
import type { SeriesDetail, TeamDetail, Id } from "../../shared/types";
import { Data, api } from "../data";
import { clubDisplayName, teamDisplayName } from "../favourite-names";
import { belgianToday, splitGames } from "../format";
import { getParam, setParam, setParams, setTitle, visibleLimit } from "../router";
import { favouriteTeams, isTeamFavourite, t, toggleTeamFavourite, type FavouriteTeam } from "../store";
import { type Option, awaitData, clubHeading, favouriteToggle, filterCount, segmented, standingsView } from "../templates";
import { chosenCompetitions, competitionFilter, competitionsOf } from "../club-teams";
import { AppElement } from "./base";
import "./calendar-feed";
import { teamResultList, teamUpcomingSchedule } from "../team-games";
import { UpcomingForm } from "../upcoming-form";

type View = "standings" | "upcoming" | "results";
const PAGE = 30;

export class TeamPage extends AppElement {
  static properties = {
    teamId: { attribute: "team-id", converter: idAttribute },
  };

  teamId: Id = 0;
  private data = new Data<TeamDetail>(this);
  private seriesData = new Data<SeriesDetail>(this);
  private opponentForm = new UpcomingForm(this);

  render() {
    const d = this.data.use(api.team(this.teamId));
    const saved = d.state === "error" ? favouriteTeams.get().find((team) => team.teamId === this.teamId) : undefined;
    if (saved && d.state === "error" && d.notFound) return this.unavailable(saved);
    if (d.state !== "ready") setTitle(saved ? this.savedName(saved) : null);
    return html`<div class="page">
      ${awaitData(d, (detail) => this.view(detail))}
      ${saved ? favouriteToggle(true, () => toggleTeamFavourite(saved), "team") : nothing}
    </div>`;
  }

  private savedName(saved: FavouriteTeam) {
    return teamDisplayName(saved.teamId, saved.label, saved.clubId, "", saved.seasonId);
  }

  private unavailable(saved: FavouriteTeam) {
    const name = this.savedName(saved);
    setTitle(name);
    return html`<div class="page">
      <header class="series-head"><h1>${name}</h1></header>
      <div class="state">
        <p>${t("teamFavouriteUnavailable")}</p>
        ${saved.clubId ? html`<a class="button" href=${appPath(`/club/${saved.clubId}?view=teams`)}>${t("browseClubTeams")}</a>` : nothing}
        ${favouriteToggle(true, () => toggleTeamFavourite(saved), "team")}
      </div>
    </div>`;
  }

  private view({ seasonId, team, series, games }: TeamDetail) {
    const saved = { seasonId, teamId: team.id, clubId: team.clubId, label: team.full || team.name };
    const name = teamDisplayName(team.id, team.name, team.clubId, team.club, seasonId);
    const fullName = teamDisplayName(team.id, saved.label, team.clubId, team.club, seasonId);
    const club = clubDisplayName(team.clubId, team.club);
    setTitle(name);
    const focus = { teamId: team.id };
    const today = belgianToday();
    // ?series=… — competition IDs for the Upcoming and Results lists.
    const competitions = competitionsOf(games);
    const chosen = chosenCompetitions(competitions, getParam("series"));
    const { results, upcoming } = splitGames(chosen.length ? games.filter((g) => chosen.includes(g.seriesId)) : games, today);
    // The league (most games) carries the standings.
    const main = series.find((item) => item.hasRanking !== false);

    const options: Option<View>[] = [];
    if (main) options.push({ value: "standings", label: t("standings") });
    options.push({ value: "upcoming", label: t("upcoming"), count: upcoming.length });
    options.push({ value: "results", label: t("results"), count: results.length });
    const defaultView = main ? "standings" : !upcoming.length && results.length ? "results" : "upcoming";
    const view = options.find((o) => o.value === getParam("view"))?.value ?? defaultView;
    const standings = view === "standings" && main ? this.seriesData.use(api.series(main.id)) : null;
    const limit = visibleLimit(PAGE);
    const more = () => setParam("limit", String(limit + PAGE));
    const grouped = getParam("layout") === "grouped";
    const seriesForms = this.opponentForm.use(view === "upcoming" ? upcoming : [], limit);
    const panel = html`
      ${view !== "standings" && competitions.length > 1
        ? html`<div class="list-filters">${competitionFilter(competitions, chosen)}${filterCount(view === "upcoming" ? upcoming.length : results.length, true)}</div>`
        : nothing}
      ${standings ? awaitData(standings, (s) => s.series.id === main?.id ? standingsView(s.standings, s.games, s.series.id, focus, getParam("table") === "stats", (stats) => setParam("table", stats ? "stats" : null)) : nothing) : nothing}
      ${view === "upcoming" ? teamUpcomingSchedule({
        games: upcoming, teamId: team.id, grouped, seriesForms, limit, onMore: more,
        onToggle: () => setParam("layout", grouped ? null : "grouped"),
      }) : nothing}
      ${view === "results" ? teamResultList(results, team.id, today, limit, more) : nothing}
    `;

    return html`
      ${clubHeading(
        { id: team.clubId, logo: team.logo, name: club || name },
        html`<h1>${name}</h1>`,
        html`<p class="muted">${t("team")}${team.clubId
          ? html` · <a class="link-quiet" aria-label=${`${t("club")} ${club}`} href=${appPath(`/club/${team.clubId}`)} data-testid="team-club">${club} ›</a>`
          : nothing}</p>`,
        favouriteToggle(isTeamFavourite(saved), () => toggleTeamFavourite(saved), "team"),
      )}

      ${series.length ? html`<nav class="series-links" aria-label=${t("seriesLabel")}>
        ${series.map((s) => html`<a class="chip chip-link" href=${appPath(`/series/${s.id}`)}>${s.name}</a>`)}
      </nav>` : nothing}

      ${segmented<View>("team-views", name, view, options, (v) => {
        if (v !== view) setParams({ view: v, limit: null });
      }, panel)}

      ${games.length ? html`<calendar-feed .path=${`/ics/team/${team.id}.ics`} .feedName=${fullName} .note=${t("calendarTextTeam", { team: name })}></calendar-feed>` : nothing}
    `;
  }
}

customElements.define("team-page", TeamPage);
