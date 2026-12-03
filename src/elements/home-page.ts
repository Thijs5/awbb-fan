import { html, nothing } from "lit";
import type { Club, ClubDetail, Game, Id, Meta, TeamDetail } from "../../shared/types";
import { compareIds, hasScore, parseId } from "../../shared/games";
import { Data, api, type Loadable } from "../data";
import { addDays, belgianToday, isWeekStart, mondayOf, splitGames } from "../format";
import { appPath } from "../paths";
import { getParam, navigate, setParam, setTitle } from "../router";
import { favouriteTeamKey, favouriteTeams, favourites, renameFavourites, t, toggleFavourite, toggleTeamFavourite, type FavouriteTeam } from "../store";
import { awaitData, clubRowLink, clubRowSubtitle, favouriteToggle, gameList, icons, linkedRow, logo, offlineNote, rowWithAction, weekNavigation } from "../templates";
import { UpcomingForm } from "../upcoming-form";
import { AppElement } from "./base";

type Schedule = ClubDetail | TeamDetail;
type ScheduleState = Loadable<Schedule> | { state: "wrong-season" };

export class HomePage extends AppElement {
  private clubs = new Data<Club[]>(this);
  private meta = new Data<Meta>(this);
  private schedules = new Map<string, Data<Schedule>>();
  private opponentForm = new UpcomingForm(this);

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
    } else if (oldClub && favourites.get().includes(parseId(oldClub) ?? 0)) {
      path = `/club/${parseId(oldClub)}`;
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
    const meta = teams.length ? this.meta.use(api.meta) : undefined;
    const season = meta?.state === "ready" ? meta.data.seasons.find((item) => item.current)?.id : undefined;
    const teamIds = teams.filter((team) => team.seasonId === season).map((team) => team.teamId);
    const directory = clubs.length || teams.some((team) => team.clubId !== null) ? this.clubs.use(api.clubs) : undefined;
    const byId = new Map<Id, Club>();
    if (directory?.state === "ready") {
      for (const club of directory.data) {
        byId.set(club.id, club);
        if (club.awbbId !== undefined) byId.set(club.awbbId, club); // teams saved with the club's old id
      }
      this.renameAliases(directory.data);
    }
    const clubIds = [...new Set(clubs.map((id) => byId.get(id)?.id ?? id))];
    const schedules = this.useSchedules(directory?.state === "loading" ? [] : clubIds, teamIds, season);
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
      ${empty ? nothing : this.weeklyGames(clubIds, teamIds, schedules, meta, !!clubs.length && directory?.state === "loading")}
      ${clubs.length && directory ? this.clubShortcuts(clubs, directory, byId) : nothing}
      ${teams.length ? this.teamShortcuts(teams, byId, meta, season) : nothing}
    </div>`;
  }

  private useSchedules(clubIds: Id[], teamIds: Id[], season: number | undefined): ScheduleState[] {
    const urls = new Set([...clubIds.map(api.club), ...teamIds.map(api.team)]);
    for (const [url, request] of this.schedules) {
      if (urls.has(url)) continue;
      request.hostDisconnected();
      this.removeController(request);
      this.schedules.delete(url);
    }

    return [...urls].map((url) => {
      let request = this.schedules.get(url);
      if (!request) {
        request = new Data<Schedule>(this);
        this.schedules.set(url, request);
      }
      const data = request.use(url);
      // The URL is shared with the public team page, so an offline copy can be
      // from an earlier season. Never mix it into a current favourite's games.
      if (data.state === "ready" && "team" in data.data && data.data.seasonId !== season) {
        return { state: "wrong-season" };
      }
      return data;
    });
  }

  private weeklyGames(
    clubIds: Id[], teamIds: Id[], schedules: ScheduleState[], meta: Loadable<Meta> | undefined, waitingForClubs: boolean,
  ) {
    const today = belgianToday();
    const current = mondayOf(today);
    const requested = getParam("week");
    const start = isWeekStart(requested) ? requested : current;
    const end = addDays(start, 6);
    const loading = waitingForClubs || meta?.state === "loading" || schedules.some((data) => data.state === "loading");
    const failures = schedules.filter((data) => data.state === "error" || data.state === "wrong-season");
    if (meta?.state === "error") failures.push(meta);
    const ready = schedules.filter((data) => data.state === "ready");
    const stale = ready.some((data) => data.stale) || (!navigator.onLine && ready.length > 0);

    // Keep the freshest copy when a match appears in more than one schedule.
    const matches = new Map<string, { game: Game; updatedAt: number }>();
    for (const schedule of ready) {
      const updatedAt = schedule.updatedAt ?? 0;
      for (const game of schedule.data.games) {
        const key = `${game.seriesId}/${game.id}`;
        const previous = matches.get(key);
        if (!previous || updatedAt > previous.updatedAt ||
          (updatedAt === previous.updatedAt && hasScore(game) && !hasScore(previous.game))) {
          matches.set(key, { game, updatedAt });
        }
      }
    }
    const games = [...matches.values()].map(({ game }) => game)
      .filter((game) => game.date >= start && game.date <= end)
      .sort((a, b) => a.date.localeCompare(b.date) ||
        (a.time?.padStart(5, "0") ?? "99").localeCompare(b.time?.padStart(5, "0") ?? "99") || compareIds(a.id, b.id));
    const { upcoming } = splitGames(games, today);
    const seriesForms = this.opponentForm.use(upcoming, upcoming.length);
    const retry = failures.flatMap((failure) => failure.state === "error" && !failure.notFound ? [failure.retry] : []);

    return html`<section class="group favourite-games" aria-labelledby="favourite-games">
      <h2 class="group-title" id="favourite-games">${t("games")}</h2>
      ${weekNavigation(start, current, (week) => setParam("week", week === current ? null : week))}
      ${loading ? awaitData({ state: "loading" }, () => nothing) : nothing}
      ${stale ? offlineNote() : nothing}
      ${failures.length ? html`<div class="state state-error" role="alert">
        <p>${t("favouriteGamesUnavailable")}</p>
        ${retry.length ? html`<button class="button" type="button" @click=${() => retry.forEach((retrySchedule) => retrySchedule())}>${t("retry")}</button>` : nothing}
      </div>` : nothing}
      ${games.length || (!loading && !failures.length)
        ? gameList({ games, focus: { clubIds, teamIds }, seriesForms, order: "asc", empty: t("noFavouriteGames"), showFinal: true })
        : nothing}
    </section>`;
  }

  /** Club favourites saved under an AWBB id that is now a Flemish club's alias. */
  private renameAliases(clubs: Club[]) {
    const aliases = new Map<Id, Id>(clubs.flatMap((club) => (club.awbbId !== undefined ? [[club.awbbId, club.id] as [Id, Id]] : [])));
    if (favourites.get().some((id) => aliases.has(id))) queueMicrotask(() => renameFavourites(aliases));
  }

  private addLink(label: string) {
    return html`<a class="button button-primary" href=${appPath("/clubs?add=favourites")}>${icons.plus()} ${label}</a>`;
  }

  private clubShortcuts(ids: Id[], directory: Loadable<Club[]>, clubs: ReadonlyMap<Id, Club>) {
    return html`<section class="group" aria-labelledby="favourite-clubs">
      <h2 class="group-title" id="favourite-clubs">${t("clubs")}</h2>
      ${awaitData(directory, () => nothing)}
      ${directory.state !== "loading" ? html`<ul class="list" data-testid="fav-list">
        ${ids.map((id) => {
          const club = clubs.get(id);
          const row = club ? clubRowLink(club, "favourite-club", nothing)
            : linkedRow({ href: `/club/${id}`, title: `${t("club")} #${id}`, trailing: nothing, testId: "favourite-club" });
          return html`<li>${rowWithAction(row, favouriteToggle(true, () => toggleFavourite(id), "club", { name: club?.name ?? `${t("club")} #${id}` }))}</li>`;
        })}
      </ul>` : nothing}
    </section>`;
  }

  private teamShortcuts(teams: FavouriteTeam[], clubs: ReadonlyMap<Id, Club>, meta: Loadable<Meta> | undefined, season: number | undefined) {
    return html`<section class="group" aria-labelledby="favourite-teams">
      <h2 class="group-title" id="favourite-teams">${t("teams")}</h2>
      <ul class="list">
        ${teams.map((team) => {
          const club = team.clubId === null ? undefined : clubs.get(team.clubId);
          const leading = logo(team.clubId, club?.logo ?? null, team.label, 36);
          const subtitle = club && clubRowSubtitle(club);
          return html`<li>
            ${team.seasonId === season
              ? rowWithAction(
                  linkedRow({ href: `/team/${team.teamId}`, title: team.label, subtitle, leading, trailing: nothing, testId: "favourite-team" }),
                  favouriteToggle(true, () => toggleTeamFavourite(team), "team", { name: team.label }),
                )
              : html`<div class="row">
                  ${leading}
                  <div class="row-text">
                    <span class="row-title">${team.label}</span>
                    ${subtitle ? html`<span class="row-sub">${subtitle}</span>` : nothing}
                    ${meta?.state === "ready" ? html`<span class="row-sub">${t("teamFavouriteOutdated")}</span>` : nothing}
                    ${meta?.state === "ready" && team.clubId
                      ? html`<a class="link-quiet" href=${appPath(`/club/${team.clubId}?view=teams`)}>${t("browseClubTeams")}</a>`
                      : nothing}
                  </div>
                  ${favouriteToggle(true, () => toggleTeamFavourite(team), "team", { name: team.label })}
                </div>`}
          </li>`;
        })}
      </ul>
    </section>`;
  }
}

customElements.define("home-page", HomePage);
