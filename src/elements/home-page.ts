import { html, nothing } from "lit";
import type { Club } from "../../shared/types";
import { Data, api } from "../data";
import { getParam } from "../router";
import { favourites, t } from "../store";
import { logo } from "../templates";
import { AppElement } from "./base";

/**
 * Home: the favourite clubs. With several favourites a switcher on top picks
 * which one is shown (?club=<id>, default the first one added).
 */
export class HomePage extends AppElement {
  private clubs = new Data<Club[]>(this);

  render() {
    const ids = favourites.get();
    if (!ids.length) return html`<clubs-page intro></clubs-page>`;
    const wanted = Number(getParam("club"));
    const active = ids.includes(wanted) ? wanted : ids[0];
    return html`
      ${ids.length > 1 ? this.switcher(ids, active) : nothing}
      <club-page club-id=${active}></club-page>
    `;
  }

  private switcher(ids: number[], active: number) {
    const list = this.clubs.use(api.clubs);
    const byId = new Map(list.state === "ready" ? list.data.map((c) => [c.id, c]) : []);
    return html`<nav class="fav-switch" aria-label=${t("myClub")} data-testid="fav-switch">
      <div class="fav-switch-inner">
        <div class="fav-switch-clubs">
          ${ids.map((id) => {
            const club = byId.get(id);
            const name = club?.name ?? "…";
            return html`<a
              href="/?club=${id}"
              class=${"fav-chip" + (id === active ? " is-active" : "")}
              aria-current=${id === active ? "page" : "false"}
              >${logo(id, club?.logo ?? null, name, 22)}<span>${name}</span></a
            >`;
          })}
        </div>
        <a href="/clubs" class="fav-chip fav-chip-add" aria-label=${t("addClub")} title=${t("addClub")}>+</a>
      </div>
    </nav>`;
  }
}

customElements.define("home-page", HomePage);
