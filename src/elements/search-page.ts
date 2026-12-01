import { appPath } from "../paths";
import { html, nothing } from "lit";
import type { Club } from "../../shared/types";
import { Data, api } from "../data";
import { getParam, setParam, setTitle } from "../router";
import { favourites, t } from "../store";
import { awaitData, clubRowLink, emptyState, filterCount, icons, normalize, searchField } from "../templates";
import { AppElement } from "./base";

/** Quick lookup of clubs; teams are reached through their club (Teams tab). */
export class SearchPage extends AppElement {
  private data = new Data<Club[]>(this);

  firstUpdated() {
    this.querySelector<HTMLInputElement>("input[type=search]")?.focus();
  }

  render() {
    setTitle(t("search"));
    const query = getParam("q") ?? "";
    return html`<div class="page">
      <h1 class="visually-hidden">${t("search")}</h1>
      ${searchField(query, t("searchClub"), (v) => setParam("q", v, { replace: true }))}
      ${awaitData(this.data.use(api.clubs), (clubs) => this.results(clubs, query))}
    </div>`;
  }

  private results(clubs: Club[], query: string) {
    const q = normalize(query.trim());
    // Name matches first, then town matches.
    const byName = q ? clubs.filter((c) => normalize(c.name).includes(q)) : [];
    const byTown = q ? clubs.filter((c) => !byName.includes(c) && normalize(c.city).includes(q)) : [];
    const found = [...byName, ...byTown];
    const shown = q ? found.slice(0, 30) : favourites.get().map((id) => clubs.find((c) => c.id === id)).filter((c): c is Club => !!c);
    return html`
      ${filterCount(q ? found.length : null)}
      ${!q ? html`<p class="muted">${t("searchHint")}</p>` : nothing}
      ${shown.length ? html`<ul class="list" data-testid=${q ? "search-results" : nothing}>${shown.map(resultRow)}</ul>`
        : q ? emptyState(t("noClubs")) : nothing}
    `;
  }
}

function resultRow(club: Club) {
  return html`<li class="result-row">
    ${clubRowLink(club, "search-result", nothing)}
    <a href=${appPath(`/club/${club.id}?view=teams`)} class="result-teams" data-testid="search-teams">${t("seeTeams")} ${icons.chevron()}</a>
  </li>`;
}

customElements.define("search-page", SearchPage);
