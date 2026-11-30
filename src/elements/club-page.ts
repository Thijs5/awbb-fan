import { html, nothing } from "lit";
import type { ClubDetail, Game } from "../../shared/types";
import { Data, api } from "../data";
import { belgianToday, teamLabel } from "../format";
import { getParam, setParam, setTitle } from "../router";
import { isFavourite, t, toggleFavourite } from "../store";
import { awaitData, calendarCard, gameList, icons, logo, multiChips, segmented } from "../templates";
import { AppElement } from "./base";
import { copyLink } from "./copy";

type View = "upcoming" | "results" | "teams";
const PAGE = 30;

export class ClubPage extends AppElement {
  static properties = {
    clubId: { type: Number, attribute: "club-id" },
    limit: { state: true },
    copied: { state: true },
  };

  clubId = 0;
  limit = PAGE;
  copied = false;
  private data = new Data<ClubDetail>(this);

  render() {
    const d = this.data.use(api.club(this.clubId));
    setTitle(d.state === "ready" ? d.data.club.name : null);
    return html`<div class="page">${awaitData(d, (detail) => this.view(detail))}</div>`;
  }

  private teams(detail: ClubDetail) {
    const { club, games } = detail;
    const map = new Map<number, { id: number; label: string; full: string; series: Map<number, { name: string; games: number }> }>();
    for (const g of games) {
      for (const s of [g.home, g.away]) {
        if (s.clubId !== club.id) continue;
        const entry = map.get(s.teamId) ?? { id: s.teamId, label: teamLabel(s.teamFull || s.team, club.name), full: s.team, series: new Map() };
        const inSeries = entry.series.get(g.seriesId) ?? { name: g.series, games: 0 };
        inSeries.games++;
        entry.series.set(g.seriesId, inSeries);
        map.set(s.teamId, entry);
      }
    }
    return [...map.values()].sort((a, b) => a.label.localeCompare(b.label, "fr", { numeric: true }));
  }

  private view(detail: ClubDetail) {
    const { club, games } = detail;
    const teams = this.teams(detail);
    // ?team=52694 or ?team=52694,51626 — any number of teams
    const wanted = (getParam("team") ?? "").split(",");
    const selected = teams.filter((x) => wanted.includes(String(x.id)));
    const ids = selected.map((x) => x.id);
    const filtered = ids.length ? games.filter((g) => ids.includes(g.home.teamId) || ids.includes(g.away.teamId)) : games;

    const today = belgianToday();
    const isResult = (g: Game) => g.status === "played" || g.date < today;
    const results = filtered.filter(isResult);
    const upcoming = filtered.filter((g) => !isResult(g));
    const viewParam = getParam("view");
    const view: View =
      viewParam === "results" || viewParam === "upcoming" || viewParam === "teams" ? viewParam : upcoming.length ? "upcoming" : "results";
    const isFav = isFavourite(club.id);
    const focus = { clubIds: [club.id] };
    const more = () => (this.limit += PAGE);

    return html`
      <header class="club-head">
        ${logo(club.id, club.logo, club.name, 64)}
        <div class="club-head-text">
          <h1>${club.name}</h1>
          <p class="muted">${club.city}${club.league ? html` · ${t("league")}: <a class="link-quiet" href="/clubs?league=${encodeURIComponent(club.league)}">${club.league}</a>` : nothing}</p>
        </div>
      </header>

      <div class="club-actions">
        ${isFav
          ? html`<span class="fav-badge" data-testid="fav-badge">${icons.star(true)} ${t("isFavourite")}</span>
              <button class="link-button" @click=${() => toggleFavourite(club.id)} data-testid="remove-favourite">${t("removeFavourite")}</button>`
          : html`<button class="button" @click=${() => toggleFavourite(club.id)} data-testid="set-favourite">${icons.star()} ${t("setFavourite")}</button>`}
      </div>

      ${teams.length > 1 && view !== "teams"
        ? multiChips<number>(t("team"), t("allTeams"), ids, teams.map((x) => ({ value: x.id, label: x.label })), (v) => {
            this.limit = PAGE;
            setParam("team", v.length ? [...v].sort((a, b) => a - b).join(",") : null);
          })
        : nothing}

      ${segmented<View>(
        t("games"),
        view,
        [
          { value: "upcoming", label: t("upcoming"), count: upcoming.length },
          { value: "results", label: t("results"), count: results.length },
          { value: "teams", label: t("teams"), count: teams.length },
        ],
        (v) => {
          this.limit = PAGE;
          setParam("view", v);
        },
      )}

      ${view === "upcoming"
        ? gameList({ games: upcoming, focus, pool: games, order: "asc", empty: t("noUpcoming"), limit: this.limit, onMore: more })
        : nothing}
      ${view === "results"
        ? gameList({ games: results, focus, pool: games, order: "desc", empty: t("noResults"), limit: this.limit, onMore: more })
        : nothing}
      ${view === "teams"
        ? html`<ul class="list" data-testid="team-list">
            ${teams.map(
              (x) => html`<li>
                <a href="/team/${x.id}" class="row row-compact" data-testid="team-row">
                  <span class="row-text">
                    <span class="row-title">${x.label} <span class="row-title-quiet">· ${x.full}</span></span>
                    <span class="row-sub"
                      >${[...x.series.values()]
                        .sort((a, b) => b.games - a.games) // league first, friendlies last
                        .map((s) => s.name)
                        .join(" · ")}</span
                    >
                  </span>
                  ${icons.chevron()}
                </a>
              </li>`,
            )}
          </ul>`
        : nothing}

      ${calendarCard(
        selected.length === 1
          ? `/ics/team/${selected[0].id}.ics`
          : selected.length
            ? `/ics/club/${club.id}.ics?teams=${[...ids].sort((a, b) => a - b).join(",")}`
            : `/ics/club/${club.id}.ics`,
        selected.length === 1
          ? t("calendarTextTeam", { team: selected[0].full })
          : selected.length
            ? t("calendarTextTeam", { team: selected.map((x) => x.label).join(", ") })
            : null,
        this.copied,
        (url) => this.copy(url),
      )}
    `;
  }

  private async copy(url: string) {
    if (await copyLink(url)) {
      this.copied = true;
      setTimeout(() => (this.copied = false), 2500);
    }
  }
}

customElements.define("club-page", ClubPage);
