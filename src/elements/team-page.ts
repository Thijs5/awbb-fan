import { appPath } from "../paths";
import { html, nothing } from "lit";
import type { Meta, SeriesDetail, TeamDetail } from "../../shared/types";
import { Data, api } from "../data";
import { belgianToday, splitGames } from "../format";
import { getParam, setParam, setTitle } from "../router";
import { isTeamFavourite, t, toggleTeamFavourite, type FavouriteTeam } from "../store";
import { type Option, awaitData, clubHeading, favouriteAction, segmented, standingsView } from "../templates";
import { AppElement } from "./base";
import "./calendar-feed";
import { teamResultList, teamUpcomingSchedule } from "../team-games";
import { UpcomingForm } from "../upcoming-form";

type View = "standings" | "upcoming" | "results";
const PAGE = 30;

export class TeamPage extends AppElement {
  static properties = {
    teamId: { type: Number, attribute: "team-id" },
    savedTeam: { attribute: false },
    limit: { state: true },
  };

  teamId = 0;
  savedTeam?: FavouriteTeam;
  limit = PAGE;
  private data = new Data<TeamDetail>(this);
  private meta = new Data<Meta>(this);
  private seriesData = new Data<SeriesDetail>(this);
  private opponentForm = new UpcomingForm(this);

  render() {
    const saved = this.savedTeam;
    if (saved) {
      const meta = this.meta.use(api.meta);
      if (meta.state !== "ready") {
        setTitle(saved.label);
        return html`<div class="page">
          ${awaitData(meta, () => nothing)}
          ${meta.state === "error" ? this.savedTeamAction(saved) : nothing}
        </div>`;
      }
      if (meta.data.seasons.find((season) => season.current)?.id !== saved.seasonId) {
        return this.unavailable(saved, "teamFavouriteOutdated");
      }
    }

    const d = this.data.use(api.team(this.teamId));
    if (saved && ((d.state === "error" && d.notFound) || (d.state === "ready" && d.data.seasonId !== saved.seasonId))) {
      return this.unavailable(saved, "teamFavouriteUnavailable");
    }
    setTitle(saved?.label ?? (d.state === "ready" ? d.data.team.name : null));
    return html`<div class="page">
      ${awaitData(d, (detail) => this.view(detail))}
      ${saved && d.state === "error" ? this.savedTeamAction(saved) : nothing}
    </div>`;
  }

  private savedTeamAction(saved: FavouriteTeam) {
    return favouriteAction(true, () => toggleTeamFavourite(saved), "team");
  }

  private unavailable(saved: FavouriteTeam, message: "teamFavouriteOutdated" | "teamFavouriteUnavailable") {
    setTitle(saved.label);
    return html`<div class="page">
      <header class="series-head"><h1>${saved.label}</h1></header>
      <div class="state">
        <p>${t(message)}</p>
        ${saved.clubId ? html`<a class="button" href=${appPath(`/club/${saved.clubId}?view=teams`)}>${t("browseClubTeams")}</a>` : nothing}
        ${this.savedTeamAction(saved)}
      </div>
    </div>`;
  }

  private view({ seasonId, team, series, games }: TeamDetail) {
    const saved = { seasonId, teamId: team.id, clubId: team.clubId, label: team.full || team.name };
    const focus = { teamId: team.id };
    const today = belgianToday();
    const { results, upcoming } = splitGames(games, today);
    // The league (most games) carries the standings.
    const main = series[0];

    const options: Option<View>[] = [];
    if (main) options.push({ value: "standings", label: t("standings") });
    options.push({ value: "upcoming", label: t("upcoming"), count: upcoming.length });
    options.push({ value: "results", label: t("results"), count: results.length });
    const defaultView = this.savedTeam ? (upcoming.length || !results.length ? "upcoming" : "results") : options[0].value;
    const view = options.find((o) => o.value === getParam("view"))?.value ?? defaultView;
    const standings = view === "standings" && main ? this.seriesData.use(api.series(main.id)) : null;
    const more = () => (this.limit += PAGE);
    const grouped = getParam("layout") === "grouped";
    const seriesForms = this.opponentForm.use(view === "upcoming" ? upcoming : [], this.limit);
    const panel = html`
      ${standings ? awaitData(standings, (s) => s.series.id === main?.id ? standingsView(s.standings, s.games, s.series.id, focus, getParam("table") === "stats", (stats) => setParam("table", stats ? "stats" : null)) : nothing) : nothing}
      ${view === "upcoming" ? teamUpcomingSchedule({
        games: upcoming, pool: games, teamId: team.id, grouped, seriesForms, limit: this.limit, onMore: more,
        onToggle: () => setParam("layout", grouped ? null : "grouped"),
      }) : nothing}
      ${view === "results" ? teamResultList(results, team.id, today, this.limit, more) : nothing}
    `;

    return html`
      ${clubHeading(
        { id: team.clubId, logo: team.logo, name: team.club || team.name },
        html`<h1>${this.savedTeam?.label ?? team.name}</h1>`,
        team.clubId
          ? html`<a class="link-quiet club-link" href=${appPath(`/club/${team.clubId}`)} data-testid="team-club">${t("club")}: ${team.club} ›</a>`
          : html`<p class="muted">${team.club}</p>`,
      )}
      ${favouriteAction(isTeamFavourite(saved), () => toggleTeamFavourite(saved), "team")}

      <nav class="series-links" aria-label=${t("seriesLabel")}>
        ${series.map((s) => html`<a class="chip chip-link" href=${appPath(`/series/${s.id}`)}>${s.name}</a>`)}
      </nav>

      ${segmented<View>("team-views", team.name, view, options, (v) => {
        this.limit = PAGE;
        setParam("view", v);
      }, panel)}

      <calendar-feed .path=${`/ics/team/${team.id}.ics`} .feedName=${team.full || team.name} .note=${t("calendarTextTeam", { team: team.name })}></calendar-feed>
    `;
  }
}

customElements.define("team-page", TeamPage);
