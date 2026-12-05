import { html, nothing } from "lit";
import { repeat } from "lit/directives/repeat.js";
import type { Club, ClubDetail, Game, Id, Meta, TeamDetail } from "../../shared/types";
import { compareIds, hasScore, parseId } from "../../shared/games";
import { Data, api, type Loadable } from "../data";
import { clubDisplayName, clubName, teamDisplayName } from "../favourite-names";
import { addDays, belgianToday, isWeekStart, mondayOf, shortDate, splitGames } from "../format";
import { appPath } from "../paths";
import { getParam, navigate, setParam, setTitle } from "../router";
import { clubSettingsKey, favouriteTeamKey, favouriteTeams, favourites, lang, renameFavourites, settingsFor, t, teamSettingsKey, toggleFavourite, toggleTeamFavourite, updateFavouriteSettings, type FavouriteTeam } from "../store";
import { addFavouritesLink, awaitData, clubRowLink, clubRowSubtitle, favouriteSettingsControl, favouriteToggle, gameList, icons, linkedRow, loadingProgress, logo, rowWithAction, savedDataNotice, weekNavigation } from "../templates";
import { UpcomingForm } from "../upcoming-form";
import { AppElement } from "./base";

type Schedule = ClubDetail | TeamDetail;
type ScheduleState = Loadable<Schedule> | { state: "wrong-season" };

function selectedWeek(current: string) {
  const requested = getParam("week");
  return isWeekStart(requested) ? requested : current;
}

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
    const gameTeams = teams.filter((team) => settingsFor(teamSettingsKey(team)).includeGames);
    const teamIds = gameTeams.filter((team) => team.seasonId === season).map((team) => team.teamId);
    const directory = clubs.length || teams.some((team) => team.clubId !== null) ? this.clubs.use(api.clubs) : undefined;
    const byId = new Map<Id, Club>();
    if (directory?.state === "ready") {
      for (const club of directory.data) {
        byId.set(club.id, club);
        if (club.awbbId !== undefined) byId.set(club.awbbId, club); // teams saved with the club's old id
      }
      this.renameAliases(directory.data);
    }
    const clubIds = [...new Set(clubs.filter((id) => settingsFor(clubSettingsKey(id)).includeGames)
      .map((id) => byId.get(id)?.id ?? id))];
    const gamesEnabled = clubIds.length > 0 || gameTeams.length > 0;
    // VBL ids are already canonical. Only numeric ids can be saved AWBB aliases.
    const waitingForClubs = directory?.state === "loading" && clubIds.some((id) => typeof id === "number");
    const schedules = this.useSchedules(
      waitingForClubs ? clubIds.filter((id) => typeof id === "string") : clubIds, teamIds, season,
    );
    setTitle(t("favourites"));
    return html`<div class="page">
      <header class="favourites-heading">
        <h1 class="page-title">${t("favourites")}</h1>
        ${empty ? nothing : addFavouritesLink()}
      </header>
      ${empty ? html`<section class="state favourites-empty" aria-labelledby="favourites-empty-title">
        <span class="favourites-empty-icon">${icons.home()}</span>
        <div>
          <h2 id="favourites-empty-title">${t("noFavourites")}</h2>
          <p>${t("noFavouritesIntro")}</p>
        </div>
        ${addFavouritesLink(true)}
      </section>` : nothing}
      ${empty ? nothing : this.weeklyGames(
        clubIds, teamIds, schedules, gameTeams.length ? meta : undefined,
        waitingForClubs, gamesEnabled,
      )}
      ${clubs.length && directory ? this.clubShortcuts(clubs, directory, byId) : nothing}
      ${teams.length ? this.teamShortcuts(teams, byId, meta, season, schedules) : nothing}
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
    clubIds: Id[], teamIds: Id[], schedules: ScheduleState[], meta: Loadable<Meta> | undefined,
    waitingForClubs: boolean, gamesEnabled: boolean,
  ) {
    const today = belgianToday();
    const current = mondayOf(today);
    const start = selectedWeek(current);
    const end = addDays(start, 6);
    const preparing = waitingForClubs || meta?.state === "loading";
    const settled = schedules.filter((data) => data.state !== "loading").length;
    const loading = preparing || settled < schedules.length;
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
      ${gamesEnabled ? weekNavigation(start, current, (week) => setParam("week", week === current ? null : week)) : nothing}
      ${loading ? loadingProgress(
        preparing ? t("preparingFavouriteSchedules") : t("loadingFavouriteSchedules", {
          done: String(settled), total: String(schedules.length),
        }),
        preparing ? undefined : { done: settled, total: schedules.length },
      ) : nothing}
      ${stale ? savedDataNotice(navigator.onLine) : nothing}
      ${failures.length ? html`<div class="state state-error" role="alert">
        <p>${t("favouriteGamesUnavailable")}</p>
        ${retry.length ? html`<button class="button" type="button" @click=${() => retry.forEach((retrySchedule) => retrySchedule())}>${t("retry")}</button>` : nothing}
      </div>` : nothing}
      ${games.length || (!loading && !failures.length)
        ? gameList({
            games, focus: { clubIds, teamIds }, seriesForms, order: "asc",
            empty: t(gamesEnabled ? "noFavouriteGames" : "allFavouriteGamesOff"), showFinal: true,
          })
        : nothing}
    </section>`;
  }

  /** Club favourites saved under an AWBB id that is now a Flemish club's alias. */
  private renameAliases(clubs: Club[]) {
    const aliases = new Map<Id, Id>(clubs.flatMap((club) => (club.awbbId !== undefined ? [[club.awbbId, club.id] as [Id, Id]] : [])));
    if (favourites.get().some((id) => aliases.has(id))) queueMicrotask(() => renameFavourites(aliases));
  }

  private clubShortcuts(ids: Id[], directory: Loadable<Club[]>, clubs: ReadonlyMap<Id, Club>) {
    return html`<section class="group" aria-labelledby="favourite-clubs">
      <h2 class="group-title" id="favourite-clubs">${t("clubs")}</h2>
      ${directory.state === "loading" ? loadingProgress(t("loadingFavouriteClubs")) : awaitData(directory, () => nothing)}
      ${directory.state !== "loading" ? html`<ul class="list" data-testid="fav-list">
        ${repeat(ids, (id) => id, (id) => {
          const club = clubs.get(id);
          const official = club?.name ?? `${t("club")} #${id}`;
          const title = club ? clubName(club) : clubDisplayName(id, official);
          const key = clubSettingsKey(id);
          const settings = settingsFor(key);
          const status = settings.includeGames ? undefined : t("favouriteGamesOff");
          const row = club ? clubRowLink(club, "favourite-club", nothing, status)
            : linkedRow({ href: `/club/${id}`, title, status, trailing: nothing, testId: "favourite-club" });
          return html`<li>${rowWithAction(
            row,
            favouriteSettingsControl(key, official, title, settings, (next) => updateFavouriteSettings(key, next)),
            favouriteToggle(true, () => toggleFavourite(id), "club", { name: title }),
          )}</li>`;
        })}
      </ul>` : nothing}
    </section>`;
  }

  private teamShortcuts(
    teams: FavouriteTeam[], clubs: ReadonlyMap<Id, Club>, meta: Loadable<Meta> | undefined,
    season: number | undefined, schedules: ScheduleState[],
  ) {
    const teamSchedules = new Map<Id, Game[]>();
    for (const schedule of schedules) {
      if (schedule.state === "ready" && "team" in schedule.data) {
        teamSchedules.set(schedule.data.team.id, schedule.data.games);
      }
    }
    const today = belgianToday();
    const weekStart = selectedWeek(mondayOf(today));
    const weekEnd = addDays(weekStart, 6);

    return html`<section class="group" aria-labelledby="favourite-teams">
      <h2 class="group-title" id="favourite-teams">${t("teams")}</h2>
      <ul class="list">
        ${repeat(teams, favouriteTeamKey, (team) => {
          const club = team.clubId === null ? undefined : clubs.get(team.clubId);
          const title = teamDisplayName(team.teamId, team.label, club?.id ?? team.clubId, club?.name, team.seasonId, club?.awbbId);
          const leading = logo(team.clubId, club?.logo ?? null, title, 36);
          const subtitle = club && clubRowSubtitle(club);
          const key = teamSettingsKey(team);
          const settings = settingsFor(key);
          const games = team.seasonId === season ? teamSchedules.get(team.teamId) : undefined;
          let status = settings.includeGames ? undefined : t("favouriteGamesOff");
          if (settings.includeGames && games && !games.some((game) => game.date >= weekStart && game.date <= weekEnd)) {
            const nextDate = games.reduce<string | undefined>((next, game) => {
              return game.date > weekEnd && game.date >= today && game.status === "scheduled" &&
                (!next || game.date < next) ? game.date : next;
            }, undefined);
            status = nextDate ? t("noTeamGamesInWeekNext", { date: shortDate(nextDate, lang.get()) }) : t("noTeamGamesInWeek");
          }
          const row = team.seasonId === season
            ? linkedRow({ href: `/team/${team.teamId}`, title, subtitle, status, leading, trailing: nothing, testId: "favourite-team" })
            : html`<div class="row">
                ${leading}
                <div class="row-text">
                  <span class="row-title">${title}</span>
                  ${subtitle ? html`<span class="row-sub">${subtitle}</span>` : nothing}
                  ${status ? html`<span class="row-sub">${status}</span>` : nothing}
                  ${meta?.state === "ready" ? html`<span class="row-sub">${t("teamFavouriteOutdated")}</span>` : nothing}
                  ${meta?.state === "ready" && team.clubId
                    ? html`<a class="link-quiet" href=${appPath(`/club/${team.clubId}?view=teams`)}>${t("browseClubTeams")}</a>`
                    : nothing}
                </div>
              </div>`;
          return html`<li>${rowWithAction(
            row,
            favouriteSettingsControl(key, team.label, title, settings, (next) => updateFavouriteSettings(key, next)),
            favouriteToggle(true, () => toggleTeamFavourite(team), "team", { name: title }),
          )}</li>`;
        })}
      </ul>
    </section>`;
  }
}

customElements.define("home-page", HomePage);
