import { appPath } from "./paths";
import { html, nothing, type TemplateResult } from "lit";
import { hasScore, isFlagged, isWinningSide } from "../shared/games";
import type { FormByTeam, Game, Standing } from "../shared/types";
import { belgianToday, dayHeading } from "./format";
import { lang, t } from "./store";
import { emptyState, fixtureForm, fixtureWhen, gameList, gameStatusTag, icons, viewSwitcher, logo, matchLink, resultBadge, showMoreButton } from "./templates";

export function filteredTeamLink(teamId: number, label: string) {
  return html`<a class="button club-filter-team-link" href=${appPath(`/team/${teamId}`)}>
    ${t("viewFilteredTeam", { team: label })} ${icons.chevron()}
  </a>`;
}

function opponentDetails(game: Game, atHome: boolean, extra: TemplateResult | typeof nothing, status: TemplateResult | typeof nothing = nothing, form?: Standing["form"]) {
  const opponent = atHome ? game.away : game.home;
  return html`<div class="team-game-opponent">
    ${logo(opponent.clubId, opponent.logo, opponent.club || opponent.team, 22)}
    <div class="team-game-details">
      <a class="team-game-name" href=${appPath(`/team/${opponent.teamId}`)}>${opponent.team}</a>
      <div class="team-game-meta">
        ${t(atHome ? "home" : "awayGame")} · <a class="game-series" href=${appPath(`/series/${game.seriesId}`)}>${game.seriesShort || game.series}</a>
        ${status}
      </div>
      ${extra}
    </div>
    ${fixtureForm(form, opponent.team)}
  </div>`;
}

export function teamUpcomingSchedule(opts: {
  games: Game[];
  teamId: number;
  grouped: boolean;
  teamLink?: TemplateResult;
  seriesForms?: ReadonlyMap<number, FormByTeam>;
  onToggle: () => void;
  limit: number;
  onMore: () => void;
}) {
  const { games, teamId, grouped, teamLink, seriesForms, onToggle, limit, onMore } = opts;
  if (!games.length && !teamLink) return emptyState(t("noUpcoming"));

  const today = belgianToday();
  return html`<div class="team-schedule">
    <div class="schedule-layout">
      ${teamLink ?? nothing}
      ${games.length ? viewSwitcher(t("scheduleLayout"), grouped, [
        { value: false, label: t("compactList"), icon: icons.list() },
        { value: true, label: t("groupByDate"), icon: icons.calendar() },
      ], onToggle) : nothing}
    </div>
    ${!games.length ? emptyState(t("noUpcoming")) : grouped
      ? gameList({ games, focus: { teamId }, seriesForms, order: "asc", empty: t("noUpcoming"), limit, onMore })
      : html`<div class="team-games">
          <ul class="list" aria-label=${t("upcoming")}>
            ${games.slice(0, limit).map((game) => {
              const atHome = game.home.teamId === teamId;
              const opponent = atHome ? game.away : game.home;
              const form = seriesForms?.get(game.seriesId);
              return html`<li class="game team-fixture" data-testid="game">
                ${matchLink(game)}
                ${fixtureWhen(game, today)}
                ${opponentDetails(game, atHome, nothing, gameStatusTag(game), form?.[opponent.teamId])}
              </li>`;
            })}
          </ul>
          ${games.length > limit ? showMoreButton(onMore) : nothing}
        </div>`}
  </div>`;
}

export function teamResultList(games: Game[], teamId: number, today: string, limit: number, onMore: () => void) {
  if (!games.length) return emptyState(t("noResults"));

  return html`<div class="team-games">
    <p class="muted small team-results-note" id="team-score-order">${t("teamScoreOrder")}</p>
    <ul class="list" aria-label=${t("results")} aria-describedby="team-score-order">
      ${games.slice(-limit).reverse().map((game) => {
        const home = game.home.teamId === teamId;
        const [team, opponent] = home ? [game.home, game.away] : [game.away, game.home];
        const date = dayHeading(game.date, lang.get(), { today: t("today"), tomorrow: t("tomorrow") }, today);
        const [, month, day] = game.date.split("-");
        const scored = hasScore(game);
        return html`<li class=${"game team-result" + (scored && isWinningSide(opponent, team) ? " is-winner" : "")} data-testid="game">
          ${matchLink(game, `${t("game")} · ${game.home.team} – ${game.away.team} · ${date}`)}
          <time class="team-game-date" datetime=${game.date} title=${date}>${Number(day)}/${Number(month)}</time>
          ${opponentDetails(game, home, team.forfeit || opponent.forfeit
            ? html`<div class="team-game-meta">${t("forfeit")}: ${[team, opponent].filter((side) => side.forfeit).map((side) => side.team).join(" · ")}</div>`
            : nothing)}
          <div class="team-result-score">
            ${scored ? html`<span>${team.score}–${opponent.score}</span>${resultBadge(game, { teamId })}`
              : isFlagged(game) ? gameStatusTag(game)
              : html`<span>–</span>`}
          </div>
        </li>`;
      })}
    </ul>
    ${games.length > limit ? showMoreButton(onMore) : nothing}
  </div>`;
}
