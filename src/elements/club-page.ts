import { html, nothing } from "lit";
import type { ClubDetail, Game } from "../../shared/types";
import { Data, api } from "../data";
import { belgianToday, teamLabel } from "../format";
import { getParam, setParam, setTitle } from "../router";
import { favourite, setFavourite, t } from "../store";
import { awaitData, calendarCard, chips, gameList, icons, logo, segmented } from "../templates";
import { AppElement } from "./base";

type View = "upcoming" | "results";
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
    const map = new Map<number, { id: number; label: string; full: string }>();
    for (const g of games) {
      for (const s of [g.home, g.away]) {
        if (s.clubId !== club.id || map.has(s.teamId)) continue;
        map.set(s.teamId, { id: s.teamId, label: teamLabel(s.teamFull || s.team, club.name), full: s.team });
      }
    }
    return [...map.values()].sort((a, b) => a.label.localeCompare(b.label, "fr", { numeric: true }));
  }

  private view(detail: ClubDetail) {
    const { club, games } = detail;
    const teams = this.teams(detail);
    const teamParam = getParam("team");
    const team = teams.find((x) => String(x.id) === teamParam) ?? null;
    const filtered = team ? games.filter((g) => g.home.teamId === team.id || g.away.teamId === team.id) : games;

    const today = belgianToday();
    const isResult = (g: Game) => g.status === "played" || g.date < today;
    const results = filtered.filter(isResult);
    const upcoming = filtered.filter((g) => !isResult(g));
    const viewParam = getParam("view");
    const view: View = viewParam === "results" || viewParam === "upcoming" ? viewParam : upcoming.length ? "upcoming" : "results";
    const isFav = favourite.get() === club.id;
    const more = () => (this.limit += PAGE);

    return html`
      <header class="club-head">
        ${logo(club.id, club.logo, club.name, 64)}
        <div class="club-head-text">
          <h1>${club.name}</h1>
          <p class="muted">${[club.city, club.province].filter(Boolean).join(" · ")}</p>
        </div>
      </header>

      <div class="club-actions">
        ${isFav
          ? html`<span class="fav-badge" data-testid="fav-badge">${icons.star(true)} ${t("isFavourite")}</span>
              <a href="/clubs" class="link-quiet">${t("changeClub")}</a>`
          : html`<button class="button" @click=${() => setFavourite(club.id)} data-testid="set-favourite">${icons.star()} ${t("setFavourite")}</button>`}
      </div>

      ${teams.length > 1
        ? chips<number>(t("team"), team?.id ?? null, [{ value: null, label: t("allTeams") }, ...teams.map((x) => ({ value: x.id, label: x.label }))], (v) => {
            this.limit = PAGE;
            setParam("team", v === null ? null : String(v));
          })
        : nothing}

      ${segmented<View>(
        t("games"),
        view,
        [
          { value: "upcoming", label: t("upcoming"), count: upcoming.length },
          { value: "results", label: t("results"), count: results.length },
        ],
        (v) => {
          this.limit = PAGE;
          setParam("view", v);
        },
      )}

      ${view === "upcoming"
        ? gameList({ games: upcoming, clubId: club.id, order: "asc", empty: t("noUpcoming"), limit: this.limit, onMore: more })
        : gameList({ games: results, clubId: club.id, order: "desc", empty: t("noResults"), limit: this.limit, onMore: more })}

      ${calendarCard(team ? `/ics/team/${team.id}.ics` : `/ics/club/${club.id}.ics`, team ? team.full : null, this.copied, (url) => this.copy(url))}
    `;
  }

  private async copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      this.copied = true;
      setTimeout(() => (this.copied = false), 2500);
    } catch {
      window.prompt(t("copyLink"), url);
    }
  }
}

customElements.define("club-page", ClubPage);
