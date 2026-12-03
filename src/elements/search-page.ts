import { html, nothing } from "lit";
import type { Club } from "../../shared/types";
import { Data, api } from "../data";
import { clubName } from "../favourite-names";
import { getParam, setParam, setTitle } from "../router";
import { favourites, t } from "../store";
import { awaitData, emptyState, filterCount, normalize, searchField } from "../templates";
import { AppElement } from "./base";
import "./club-disclosure";

/** Quick lookup of clubs; a result opens in place to show the club's teams. */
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
    const byName = q ? clubs.filter((c) => normalize(clubName(c)).includes(q) || normalize(c.name).includes(q)) : [];
    const byTown = q ? clubs.filter((c) => !byName.includes(c) && normalize(c.city).includes(q)) : [];
    const found = [...byName, ...byTown];
    const shown = q ? found.slice(0, 30) : favourites.get().map((id) => clubs.find((c) => c.id === id)).filter((c): c is Club => !!c);
    return html`
      ${filterCount(q ? found.length : null)}
      ${!q ? html`<p class="muted">${t("searchHint")}</p>` : nothing}
      ${shown.length ? html`<ul class="list search-results" data-testid=${q ? "search-results" : nothing}>${shown.map((club) => html`<li><club-disclosure .club=${club}></club-disclosure></li>`)}</ul>`
        : q ? emptyState(t("noClubs")) : nothing}
    `;
  }
}

customElements.define("search-page", SearchPage);
