import { appPath, idAttribute } from "../paths";
import { html, nothing } from "lit";
import type { ClubDetail, Id } from "../../shared/types";
import { Data, api } from "../data";
import { compareIds } from "../../shared/games";
import { clubName } from "../favourite-names";
import { belgianToday, splitGames } from "../format";
import { chosenCompetitions, clubTeams, competitionFilter, competitionsOf, teamRows } from "../club-teams";
import { getParam, setParam, setParams, setTitle, visibleLimit } from "../router";
import { isFavourite, isTeamFavourite, t, toggleFavourite, toggleTeamFavourite } from "../store";
import { awaitData, clubHeading, favouriteToggle, filterCount, gameList, multiChips, segmented } from "../templates";
import { AppElement } from "./base";
import { filteredTeamLink, teamUpcomingSchedule } from "../team-games";
import { UpcomingForm } from "../upcoming-form";
import "./calendar-feed";

type View = "upcoming" | "results" | "teams";
const PAGE = 30;

export class ClubPage extends AppElement {
  static properties = {
    clubId: { attribute: "club-id", converter: idAttribute },
  };

  clubId: Id = 0;
  private data = new Data<ClubDetail>(this);
  private opponentForm = new UpcomingForm(this);

  render() {
    const d = this.data.use(api.club(this.clubId));
    setTitle(d.state === "ready" ? clubName(d.data.club) : null);
    return html`<div class="page">${awaitData(d, (detail) => this.view(detail))}</div>`;
  }

  private view(detail: ClubDetail) {
    const { seasonId, club, games } = detail;
    const teams = clubTeams(detail);
    const name = clubName(club);
    // ?team=52694 or ?team=52694,51626 — any number of teams
    const wanted = (getParam("team") ?? "").split(",");
    const selected = teams.filter((x) => wanted.includes(String(x.id)));
    const ids = selected.map((x) => x.id);
    const byTeam = ids.length ? games.filter((g) => ids.includes(g.home.teamId) || ids.includes(g.away.teamId)) : games;
    // ?series=… — competition IDs of the shown teams.
    const competitions = competitionsOf(byTeam);
    const series = chosenCompetitions(competitions, getParam("series"));
    const filtered = series.length ? byTeam.filter((g) => series.includes(g.seriesId)) : byTeam;

    const today = belgianToday();
    const { results, upcoming } = splitGames(filtered, today);
    const viewParam = getParam("view");
    const view: View =
      viewParam === "results" || viewParam === "upcoming" || viewParam === "teams"
        ? viewParam
        : games.some((game) => game.status !== "played" && game.date >= today) ? "upcoming" : "results";
    const isFav = isFavourite(club.id);
    const focus = { clubIds: [club.id] };
    const limit = visibleLimit(PAGE);
    const more = () => setParam("limit", String(limit + PAGE));
    const grouped = getParam("layout") === "grouped";
    const seriesForms = this.opponentForm.use(view === "upcoming" ? upcoming : [], limit);
    const teamLink = selected.length === 1 ? filteredTeamLink(selected[0].id, selected[0].label) : undefined;
    const filters = teams.map((team) => {
      const saved = { seasonId, teamId: team.id, clubId: club.id, label: team.savedLabel };
      return {
        value: team.id,
        label: team.label,
        // Older offline responses did not record the season.
        action: Number.isSafeInteger(seasonId) && seasonId > 0
          ? favouriteToggle(isTeamFavourite(saved), () => toggleTeamFavourite(saved), "team", { chip: team.label })
          : undefined,
      };
    });

    // Filters belong to the game lists, so they sit under the tabs (and not on the Teams tab).
    // Team chips choose whose games the page shows, so they sit above the tabs. They stay on the Teams tab
    // (the tabs would jump otherwise) but do not apply there, so they are disabled.
    const teamFilter = teams.length > 1 ? html`<div class="team-filter" ?inert=${view === "teams"}>${multiChips(t("team"), t("allTeams"), ids, filters, (v) => {
      if (v.length || ids.length) {
        setParams({ team: v.length ? [...v].sort(compareIds).join(",") : null, limit: null });
      }
    })}</div>` : nothing;
    // The competition narrows the game list, so it sits under the tabs.
    const gameFilters = view === "teams" || competitions.length < 2 ? nothing : html`<div class="list-filters">
      ${competitionFilter(competitions, series)}
    </div>`;

    const panel = html`
      ${gameFilters}
      ${view !== "teams" ? filterCount(view === "upcoming" ? upcoming.length : results.length, true) : nothing}
      ${view === "upcoming" ? ids.length === 1
        ? teamUpcomingSchedule({
            games: upcoming, teamId: ids[0], grouped, teamLink, seriesForms, limit, onMore: more,
            onToggle: () => setParam("layout", grouped ? null : "grouped"),
          })
        : gameList({ games: upcoming, focus, seriesForms, order: "asc", empty: t("noUpcoming"), limit, onMore: more })
        : nothing}
      ${view === "results"
        ? html`${teamLink ? html`<div class="schedule-layout">${teamLink}</div>` : nothing}
            ${gameList({ games: results, focus, order: "desc", empty: t("noResults"), limit, onMore: more })}`
        : nothing}
      ${view === "teams"
        ? html`<ul class="list" data-testid="team-list">${teamRows(teams)}</ul>`
        : nothing}
    `;

    return html`
      ${clubHeading(
        { ...club, name }, html`<h1>${name}</h1>`,
        html`<p class="muted">${t("club")}${club.city ? html` · ${club.city}` : nothing}${club.league && club.league !== club.city
          ? html` · <a class="link-quiet" aria-label=${`${t("league")} ${club.league}`} href=${appPath(`/clubs?league=${encodeURIComponent(club.league)}`)}>${club.league}</a>`
          : nothing}</p>`,
        favouriteToggle(isFav, () => toggleFavourite(club.id)),
      )}

      ${teamFilter}

      ${segmented<View>("club-views", t("games"), view, [
        { value: "upcoming", label: t("upcoming"), count: upcoming.length },
        { value: "results", label: t("results"), count: results.length },
        { value: "teams", label: t("teams"), count: teams.length },
      ], (v) => {
        if (v !== view) setParams({ view: v, limit: null });
      }, panel)}

      <calendar-feed
        .feedName=${selected.length === 1 ? selected[0].full : name}
        .path=${selected.length === 1
          ? `/ics/team/${selected[0].id}.ics`
          : selected.length
            ? `/ics/club/${club.id}.ics?teams=${[...ids].sort(compareIds).join(",")}`
            : `/ics/club/${club.id}.ics`}
        .note=${selected.length === 1
          ? t("calendarTextTeam", { team: selected[0].full })
          : selected.length
            ? t("calendarTextTeam", { team: selected.map((x) => x.label).join(", ") })
            : null}
      ></calendar-feed>
    `;
  }
}

customElements.define("club-page", ClubPage);
