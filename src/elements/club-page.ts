import { appPath } from "../paths";
import { html, nothing } from "lit";
import type { ClubDetail } from "../../shared/types";
import { Data, api } from "../data";
import { belgianToday, splitGames, teamLabel } from "../format";
import { getParam, setParam, setParams, setTitle, visibleLimit } from "../router";
import { isFavourite, isTeamFavourite, t, toggleFavourite, toggleTeamFavourite } from "../store";
import { awaitData, clubHeading, favouriteToggle, filterCount, gameList, linkedRow, multiChips, segmented } from "../templates";
import { AppElement } from "./base";
import { filteredTeamLink, teamUpcomingSchedule } from "../team-games";
import { UpcomingForm } from "../upcoming-form";
import "./calendar-feed";

type View = "upcoming" | "results" | "teams";
const PAGE = 30;

export class ClubPage extends AppElement {
  static properties = {
    clubId: { type: Number, attribute: "club-id" },
  };

  clubId = 0;
  private data = new Data<ClubDetail>(this);
  private opponentForm = new UpcomingForm(this);

  render() {
    const d = this.data.use(api.club(this.clubId));
    setTitle(d.state === "ready" ? d.data.club.name : null);
    return html`<div class="page">${awaitData(d, (detail) => this.view(detail))}</div>`;
  }

  private teams(detail: ClubDetail) {
    const { club, games } = detail;
    const map = new Map<number, { id: number; label: string; full: string; savedLabel: string; series: Map<number, { name: string; games: number }> }>();
    for (const g of games) {
      for (const s of [g.home, g.away]) {
        if (s.clubId !== club.id) continue;
        const entry = map.get(s.teamId) ?? { id: s.teamId, label: teamLabel(s.teamFull || s.team, club.name), full: s.team, savedLabel: s.teamFull || s.team, series: new Map() };
        const inSeries = entry.series.get(g.seriesId) ?? { name: g.series, games: 0 };
        inSeries.games++;
        entry.series.set(g.seriesId, inSeries);
        map.set(s.teamId, entry);
      }
    }
    return [...map.values()].sort((a, b) => a.label.localeCompare(b.label, "fr", { numeric: true }));
  }

  private view(detail: ClubDetail) {
    const { seasonId, club, games } = detail;
    const teams = this.teams(detail);
    // ?team=52694 or ?team=52694,51626 — any number of teams
    const wanted = (getParam("team") ?? "").split(",");
    const selected = teams.filter((x) => wanted.includes(String(x.id)));
    const ids = selected.map((x) => x.id);
    const filtered = ids.length ? games.filter((g) => ids.includes(g.home.teamId) || ids.includes(g.away.teamId)) : games;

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
          ? favouriteToggle(isTeamFavourite(saved), () => toggleTeamFavourite(saved), "team", team.label)
          : undefined,
      };
    });

    const panel = html`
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
        ? html`<ul class="list" data-testid="team-list">
            ${teams.map(
              (x) => html`<li>
                ${linkedRow({
                  href: `/team/${x.id}`,
                  title: html`${x.label} <span class="row-title-quiet">· ${x.full}</span>`,
                  subtitle: [...x.series.values()]
                    .sort((a, b) => b.games - a.games) // league first, friendlies last
                    .map((s) => s.name)
                    .join(" · "),
                  compact: true,
                  testId: "team-row",
                })}
              </li>`,
            )}
          </ul>`
        : nothing}
    `;

    return html`
      ${clubHeading(
        club, html`<h1>${club.name}</h1>`,
        html`<p class="muted">${t("club")}${club.city ? html` · ${club.city}` : nothing}${club.league && club.league !== club.city
          ? html` · <a class="link-quiet" aria-label=${`${t("league")} ${club.league}`} href=${appPath(`/clubs?league=${encodeURIComponent(club.league)}`)}>${club.league}</a>`
          : nothing}</p>`,
        favouriteToggle(isFav, () => toggleFavourite(club.id)),
      )}

      ${teams.length > 1 && view !== "teams" ? html`
        ${multiChips(t("team"), t("allTeams"), ids, filters, (v) => {
          if (v.length || ids.length) {
            setParams({ team: v.length ? [...v].sort((a, b) => a - b).join(",") : null, limit: null });
          }
        })}
        ${filterCount(view === "upcoming" ? upcoming.length : results.length, true)}
      ` : nothing}

      ${segmented<View>("club-views", t("games"), view, [
        { value: "upcoming", label: t("upcoming"), count: upcoming.length },
        { value: "results", label: t("results"), count: results.length },
        { value: "teams", label: t("teams"), count: teams.length },
      ], (v) => {
        if (v !== view) setParams({ view: v, limit: null });
      }, panel)}

      <calendar-feed
        .feedName=${selected.length === 1 ? selected[0].full : club.name}
        .path=${selected.length === 1
          ? `/ics/team/${selected[0].id}.ics`
          : selected.length
            ? `/ics/club/${club.id}.ics?teams=${[...ids].sort((a, b) => a - b).join(",")}`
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
