import { html, nothing } from "lit";
import type { Club, Meta } from "../../shared/types";
import { Data, api, type Loadable } from "../data";
import { appPath } from "../paths";
import { navigate, setTitle } from "../router";
import { favouriteTeamKey, favouriteTeams, favourites, t, toggleTeamFavourite, type FavouriteTeam } from "../store";
import { awaitData, clubRowLink, clubRowSubtitle, favouriteToggle, icons, linkedRow, logo } from "../templates";
import { AppElement } from "./base";

export class HomePage extends AppElement {
  private clubs = new Data<Club[]>(this);
  private meta = new Data<Meta>(this);

  protected updated() {
    if (!this.isConnected) return;
    const params = new URLSearchParams(location.search);
    const oldTeam = params.get("favTeam");
    const oldClub = params.get("club");
    let path: string | undefined;
    if (oldTeam) {
      const meta = this.meta.value;
      const season = meta.state === "ready" ? meta.data.seasons.find((item) => item.current)?.id : undefined;
      const team = favouriteTeams.get().find((item) => item.seasonId === season && favouriteTeamKey(item) === oldTeam);
      if (team) path = `/team/${team.teamId}`;
    } else if (oldClub && favourites.get().includes(Number(oldClub))) {
      path = `/club/${Number(oldClub)}`;
    } else if (!oldClub && (params.get("browse") === "clubs" || params.has("league"))) {
      path = "/clubs";
    }

    if (!path) return;
    for (const key of ["club", "favTeam", "browse"]) params.delete(key);
    navigate(appPath(path + (params.size ? `?${params}` : "") + location.hash), { replace: true });
  }

  render() {
    const clubs = favourites.get();
    const teams = favouriteTeams.get();
    const empty = !clubs.length && !teams.length;
    const directory = clubs.length || teams.some((team) => team.clubId !== null) ? this.clubs.use(api.clubs) : undefined;
    const byId = new Map(directory?.state === "ready" ? directory.data.map((club) => [club.id, club]) : []);
    setTitle(t("favourites"));
    return html`<div class="page">
      <header class="favourites-heading">
        <h1 class="page-title">${t("favourites")}</h1>
        ${empty ? nothing : this.addLink(t("addFavourites"))}
      </header>
      ${empty ? html`<section class="state favourites-empty" aria-labelledby="favourites-empty-title">
        <span class="favourites-empty-icon">${icons.home()}</span>
        <div>
          <h2 id="favourites-empty-title">${t("noFavourites")}</h2>
          <p>${t("noFavouritesIntro")}</p>
        </div>
        ${this.addLink(t("addFirstFavourite"))}
      </section>` : nothing}
      ${clubs.length && directory ? this.clubShortcuts(clubs, directory, byId) : nothing}
      ${teams.length ? this.teamShortcuts(teams, byId) : nothing}
    </div>`;
  }

  private addLink(label: string) {
    return html`<a class="button button-primary" href=${appPath("/clubs?add=favourites")}>${icons.plus()} ${label}</a>`;
  }

  private clubShortcuts(ids: number[], directory: Loadable<Club[]>, clubs: ReadonlyMap<number, Club>) {
    return html`<section class="group" aria-labelledby="favourite-clubs">
      <h2 class="group-title" id="favourite-clubs">${t("clubs")}</h2>
      ${awaitData(directory, () => nothing)}
      ${directory.state !== "loading" ? html`<ul class="list" data-testid="fav-list">
        ${ids.map((id) => {
          const club = clubs.get(id);
          return html`<li>${club ? clubRowLink(club, "favourite-club")
            : linkedRow({ href: `/club/${id}`, title: `${t("club")} #${id}`, testId: "favourite-club" })}</li>`;
        })}
      </ul>` : nothing}
    </section>`;
  }

  private teamShortcuts(teams: FavouriteTeam[], clubs: ReadonlyMap<number, Club>) {
    const meta = this.meta.use(api.meta);
    const season = meta.state === "ready" ? meta.data.seasons.find((item) => item.current)?.id : undefined;
    return html`<section class="group" aria-labelledby="favourite-teams">
      <h2 class="group-title" id="favourite-teams">${t("teams")}</h2>
      ${awaitData(meta, () => nothing)}
      <ul class="list">
        ${teams.map((team) => {
          const club = team.clubId === null ? undefined : clubs.get(team.clubId);
          const leading = logo(team.clubId, club?.logo ?? null, team.label, 36);
          const subtitle = club && clubRowSubtitle(club);
          return html`<li>
            ${team.seasonId === season
              ? linkedRow({ href: `/team/${team.teamId}`, title: team.label, subtitle, leading, testId: "favourite-team" })
              : html`<div class="row">
                  ${leading}
                  <div class="row-text">
                    <span class="row-title">${team.label}</span>
                    ${subtitle ? html`<span class="row-sub">${subtitle}</span>` : nothing}
                    ${meta.state === "ready" ? html`<span class="row-sub">${t("teamFavouriteOutdated")}</span>` : nothing}
                    ${meta.state === "ready" && team.clubId
                      ? html`<a class="link-quiet" href=${appPath(`/club/${team.clubId}?view=teams`)}>${t("browseClubTeams")}</a>`
                      : nothing}
                  </div>
                  ${favouriteToggle(true, () => toggleTeamFavourite(team), "team")}
                </div>`}
          </li>`;
        })}
      </ul>
    </section>`;
  }
}

customElements.define("home-page", HomePage);
