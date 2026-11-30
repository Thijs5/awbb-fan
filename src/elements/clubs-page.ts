import { html, nothing } from "lit";
import type { Club } from "../../shared/types";
import { Data, api } from "../data";
import { getParam, setParam, setTitle } from "../router";
import { favourite, t } from "../store";
import { awaitData, chips, icons, logo, normalize, searchField } from "../templates";
import { AppElement } from "./base";

const LIMIT = 60;

export class ClubsPage extends AppElement {
  static properties = {
    intro: { type: Boolean },
    query: { state: true },
  };

  intro = false;
  query = "";
  private data = new Data<Club[]>(this);

  render() {
    setTitle(this.intro ? null : t("clubs"));
    return html`<div class="page">
      ${this.intro
        ? html`<header class="intro"><h1>${t("chooseClub")}</h1><p>${t("chooseClubIntro")}</p></header>`
        : html`<h1 class="page-title">${t("clubs")}</h1>`}
      ${awaitData(this.data.use(api.clubs), (clubs) => this.list(clubs))}
    </div>`;
  }

  private list(clubs: Club[]) {
    const province = getParam("province");
    const provinces = [...new Set(clubs.map((c) => c.province).filter(Boolean))].sort(
      (a, b) => Number(a === "Autre") - Number(b === "Autre") || a.localeCompare(b, "fr"),
    );
    const q = normalize(this.query.trim());
    const matches = clubs.filter(
      (c) => (!province || c.province === province) && (!q || normalize(`${c.name} ${c.city} ${c.ref ?? ""}`).includes(q)),
    );
    const favId = favourite.get();
    const fav = clubs.find((c) => c.id === favId);

    return html`
      ${searchField(this.query, t("searchClub"), (v) => (this.query = v))}
      ${chips<string>(t("clubs"), province, [{ value: null, label: t("allProvinces") }, ...provinces.map((p) => ({ value: p, label: p }))], (v) =>
        setParam("province", v),
      )}
      ${fav && !q && !province ? html`<ul class="list list-fav">${clubRow(fav, true)}</ul>` : nothing}
      ${matches.length
        ? html`<ul class="list" data-testid="club-list">${matches.slice(0, q ? 200 : LIMIT).map((c) => clubRow(c, c.id === favId))}</ul>`
        : html`<p class="empty">${t("noClubs")}</p>`}
      ${!q && matches.length > LIMIT ? html`<p class="muted small center">${LIMIT} / ${matches.length} — ${t("searchClub")}</p>` : nothing}
    `;
  }
}

function clubRow(club: Club, isFav: boolean) {
  return html`<li>
    <a href="/club/${club.id}" class="row" data-testid="club-row">
      ${logo(club.id, club.logo, club.name, 36)}
      <span class="row-text">
        <span class="row-title">${club.name}</span>
        <span class="row-sub">${club.city}</span>
      </span>
      ${isFav ? html`<span class="row-fav">${icons.star(true)}</span>` : icons.chevron()}
    </a>
  </li>`;
}

customElements.define("clubs-page", ClubsPage);
