import { html, nothing } from "lit";
import type { Club } from "../../shared/types";
import { Data, api } from "../data";
import { setTitle } from "../router";
import { favourites, t } from "../store";
import { awaitData, icons, logo, normalize, searchField } from "../templates";
import { AppElement } from "./base";

/** Quick lookup of clubs; teams are reached through their club (Teams tab). */
export class SearchPage extends AppElement {
  static properties = { query: { state: true } };

  query = "";
  private data = new Data<Club[]>(this);

  firstUpdated() {
    this.querySelector<HTMLInputElement>("input[type=search]")?.focus();
  }

  render() {
    setTitle(t("search"));
    return html`<div class="page">
      <h1 class="visually-hidden">${t("search")}</h1>
      ${searchField(this.query, t("searchClub"), (v) => (this.query = v))}
      ${awaitData(this.data.use(api.clubs), (clubs) => this.results(clubs))}
    </div>`;
  }

  private results(clubs: Club[]) {
    const q = normalize(this.query.trim());
    if (!q) {
      const favs = favourites.get().map((id) => clubs.find((c) => c.id === id)).filter((c): c is Club => !!c);
      return html`<p class="muted">${t("searchHint")}</p>
        ${favs.length ? html`<ul class="list">${favs.map((c) => resultRow(c))}</ul>` : nothing}`;
    }
    // Name matches first, then town matches.
    const byName = clubs.filter((c) => normalize(c.name).includes(q));
    const byTown = clubs.filter((c) => !byName.includes(c) && normalize(`${c.city} ${c.ref ?? ""}`).includes(q));
    const found = [...byName, ...byTown].slice(0, 30);
    return found.length
      ? html`<ul class="list" data-testid="search-results">${found.map((c) => resultRow(c))}</ul>`
      : html`<p class="empty">${t("noClubs")}</p>`;
  }
}

function resultRow(club: Club) {
  return html`<li class="result-row">
    <a href="/club/${club.id}" class="row" data-testid="search-result">
      ${logo(club.id, club.logo, club.name, 36)}
      <span class="row-text">
        <span class="row-title">${club.name}</span>
        <span class="row-sub">${[club.city, club.league === club.city ? "" : club.league].filter(Boolean).join(" · ")}</span>
      </span>
    </a>
    <a href="/club/${club.id}?view=teams" class="result-teams" data-testid="search-teams">${t("seeTeams")} ${icons.chevron()}</a>
  </li>`;
}

customElements.define("search-page", SearchPage);
