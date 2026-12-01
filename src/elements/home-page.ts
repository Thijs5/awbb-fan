import { appPath } from "../paths";
import { html, nothing } from "lit";
import { keyed } from "lit/directives/keyed.js";
import type { Club } from "../../shared/types";
import { Data, api } from "../data";
import { getParam } from "../router";
import { favouriteTeamKey, favouriteTeams, favourites, t, type FavouriteTeam } from "../store";
import { icons, logo } from "../templates";
import { AppElement } from "./base";

/**
 * Home shows the selected saved club or team. Existing club selections keep
 * their URL and clubs keep priority when no favourite is specified.
 */
export class HomePage extends AppElement {
  private clubs = new Data<Club[]>(this);

  render() {
    const ids = favourites.get();
    const teams = favouriteTeams.get();
    if (!ids.length && !teams.length) return html`<clubs-page intro></clubs-page>`;
    const wanted = Number(getParam("club"));
    const activeClub = ids.includes(wanted) ? wanted : ids[0];
    const activeTeam = teams.find((team) => favouriteTeamKey(team) === getParam("favTeam")) ?? (activeClub ? undefined : teams[0]);
    return html`
      ${teams.length || ids.length > 1 ? this.switcher(ids, teams, activeTeam ? undefined : activeClub, activeTeam) : nothing}
      ${activeTeam
        ? keyed(favouriteTeamKey(activeTeam), html`<team-page team-id=${activeTeam.teamId} .savedTeam=${activeTeam}></team-page>`)
        : html`<club-page club-id=${activeClub}></club-page>`}
    `;
  }

  private switcher(ids: number[], teams: FavouriteTeam[], activeClub?: number, activeTeam?: FavouriteTeam) {
    const list = ids.length ? this.clubs.use(api.clubs) : null;
    const byId = new Map(list?.state === "ready" ? list.data.map((c) => [c.id, c]) : []);
    const addLabel = t(teams.length ? "findClubsAndTeams" : "addClub");
    return html`<nav class="fav-switch" aria-label=${t("favourites")} data-testid="fav-switch">
      <div class="fav-switch-inner">
        <div class="fav-switch-clubs">
          ${ids.map((id) => {
            const club = byId.get(id);
            const name = club?.name ?? "…";
            return html`<a
              href=${appPath(`/?club=${id}`)}
              class=${"fav-chip" + (id === activeClub ? " is-active" : "")}
              aria-current=${id === activeClub ? "page" : "false"}
              >${logo(id, club?.logo ?? null, name, 22)}<span>${name}</span></a
            >`;
          })}
          ${teams.map((team) => html`<a
            href=${appPath(`/?favTeam=${favouriteTeamKey(team)}`)}
            class=${"fav-chip" + (team === activeTeam ? " is-active" : "")}
            aria-current=${team === activeTeam ? "page" : "false"}
            >${icons.star()}<span>${team.label}</span></a
          >`)}
        </div>
        <a href=${appPath("/clubs")} class="fav-chip fav-chip-add" aria-label=${addLabel} title=${addLabel}>+</a>
      </div>
    </nav>`;
  }
}

customElements.define("home-page", HomePage);
