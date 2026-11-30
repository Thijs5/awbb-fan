import { html, nothing } from "lit";
import type { Game, SeriesDetail, TeamDetail } from "../../shared/types";
import { Data, api } from "../data";
import { belgianToday } from "../format";
import { getParam, setParam, setTitle } from "../router";
import { t } from "../store";
import { type Option, awaitData, calendarCard, gameList, logo, segmented, standingsTable } from "../templates";
import { AppElement } from "./base";
import { copyLink } from "./copy";

type View = "standings" | "upcoming" | "results";
const PAGE = 30;

export class TeamPage extends AppElement {
  static properties = {
    teamId: { type: Number, attribute: "team-id" },
    limit: { state: true },
    copied: { state: true },
  };

  teamId = 0;
  limit = PAGE;
  copied = false;
  private data = new Data<TeamDetail>(this);
  private seriesData = new Data<SeriesDetail>(this);

  render() {
    const d = this.data.use(api.team(this.teamId));
    setTitle(d.state === "ready" ? d.data.team.name : null);
    return html`<div class="page">${awaitData(d, (detail) => this.view(detail))}</div>`;
  }

  private view({ team, series, games }: TeamDetail) {
    const focus = { teamId: team.id };
    const today = belgianToday();
    const isResult = (g: Game) => g.status === "played" || g.date < today;
    const results = games.filter(isResult);
    const upcoming = games.filter((g) => !isResult(g));
    // The league (most games) carries the standings.
    const main = series[0];
    const standings = main ? this.seriesData.use(api.series(main.id)) : null;

    const options: Option<View>[] = [];
    if (main) options.push({ value: "standings", label: t("standings") });
    options.push({ value: "upcoming", label: t("upcoming"), count: upcoming.length });
    options.push({ value: "results", label: t("results"), count: results.length });
    const view = (options.find((o) => o.value === getParam("view")) ?? options[0]).value;
    const more = () => (this.limit += PAGE);

    return html`
      <header class="club-head">
        ${logo(team.clubId, team.logo, team.club || team.name, 64)}
        <div class="club-head-text">
          <h1>${team.name}</h1>
          ${team.clubId
            ? html`<a class="link-quiet club-link" href="/club/${team.clubId}" data-testid="team-club">${t("club")}: ${team.club} ›</a>`
            : html`<p class="muted">${team.club}</p>`}
        </div>
      </header>

      <nav class="series-links" aria-label=${t("seriesLabel")}>
        ${series.map((s) => html`<a class="chip chip-link" href="/series/${s.id}">${s.name}</a>`)}
      </nav>

      ${segmented<View>(team.name, view, options, (v) => {
        this.limit = PAGE;
        setParam("view", v);
      })}

      ${view === "standings" && standings
        ? awaitData(standings, (s) => html`${s.series.id !== main?.id ? nothing : standingsTable(s.standings, focus)}`)
        : nothing}
      ${view === "upcoming" ? gameList({ games: upcoming, focus, pool: games, order: "asc", empty: t("noUpcoming"), limit: this.limit, onMore: more }) : nothing}
      ${view === "results" ? gameList({ games: results, focus, pool: games, order: "desc", empty: t("noResults"), limit: this.limit, onMore: more }) : nothing}

      ${calendarCard(`/ics/team/${team.id}.ics`, t("calendarTextTeam", { team: team.name }), this.copied, async (url) => {
        if (await copyLink(url)) {
          this.copied = true;
          setTimeout(() => (this.copied = false), 2500);
        }
      })}
    `;
  }
}

customElements.define("team-page", TeamPage);
