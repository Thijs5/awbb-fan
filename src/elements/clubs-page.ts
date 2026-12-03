import { html, nothing } from "lit";
import type { Club } from "../../shared/types";
import { Data, api } from "../data";
import { clubName } from "../favourite-names";
import { getParam, setParam, setTitle } from "../router";
import { favourites, t } from "../store";
import { awaitData, chips, clubRowLink, emptyState, filterCount, icons, normalize, searchField } from "../templates";
import { AppElement } from "./base";

const LIMIT = 60;
const LEAGUE_ORDER = [
  "Bxl-BW", "Hainaut", "Liège", "Luxembourg", "Namur",
  "Antwerpen", "Limburg", "Oost-Vlaanderen", "Vlaams-Brabant", "West-Vlaanderen", "National",
];
const leagueOrder = (l: string) => (LEAGUE_ORDER.includes(l) ? LEAGUE_ORDER.indexOf(l) : 99);

export class ClubsPage extends AppElement {
  private data = new Data<Club[]>(this);
  private wasAdding = false;

  private get adding() {
    return getParam("add") === "favourites";
  }

  protected updated() {
    const adding = this.adding;
    if (adding && !this.wasAdding) this.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
    this.wasAdding = adding;
  }

  render() {
    const adding = this.adding;
    const query = getParam("q") ?? "";
    const title = t(adding ? "addFavourites" : "clubs");
    setTitle(title);
    return html`<div class="page">
      ${adding
        ? html`<header class="intro"><h1>${title}</h1><p>${t("addFavouritesIntro")}</p></header>`
        : html`<h1 class="page-title">${title}</h1>`}
      ${searchField(query, t("searchClub"), (v) => setParam("q", v, { replace: true }))}
      ${awaitData(this.data.use(api.clubs), (clubs) => this.list(clubs, query))}
    </div>`;
  }

  private list(clubs: Club[], query: string) {
    // Filter on the league clubs play in, not their address: Orp-Jauche (Brabant wallon) plays in Liège.
    const wanted = getParam("league");
    const leagues = [...new Set(clubs.map((c) => c.league).filter(Boolean))].sort((a, b) => leagueOrder(a) - leagueOrder(b) || a.localeCompare(b, "fr"));
    const league = leagues.find((value) => value === wanted) ?? null;
    const q = normalize(query.trim());
    const matches = clubs.filter(
      (c) => (!league || c.league === league) && (!q || normalize(`${clubName(c)} ${c.name} ${c.city} ${c.ref ?? ""}`).includes(q)),
    );
    const favIds = favourites.get();
    const favs = favIds.map((id) => clubs.find((c) => c.id === id)).filter((c): c is Club => !!c);

    return html`
      ${chips<string>(t("clubs"), league, [{ value: null, label: t("allProvinces") }, ...leagues.map((p) => ({ value: p, label: p }))], (v) =>
        setParam("league", v),
      )}
      ${filterCount(matches.length)}
      ${favs.length && !q && !league ? html`<ul class="list list-fav" data-testid="fav-list">${favs.map((c) => clubRow(c, true))}</ul>` : nothing}
      ${matches.length
        ? html`<ul class="list" data-testid="club-list">${matches.slice(0, q ? 200 : LIMIT).map((c) => clubRow(c, favIds.includes(c.id)))}</ul>`
        : emptyState(t("noClubs"))}
      ${!q && matches.length > LIMIT ? html`<p class="muted small center">${LIMIT} / ${matches.length} — ${t("searchClub")}</p>` : nothing}
    `;
  }
}

function clubRow(club: Club, isFav: boolean) {
  const trailing = isFav ? html`<span class="row-fav">${icons.star(true)}</span>${icons.chevron()}` : undefined;
  return html`<li>${clubRowLink(club, "club-row", trailing)}</li>`;
}

customElements.define("clubs-page", ClubsPage);
