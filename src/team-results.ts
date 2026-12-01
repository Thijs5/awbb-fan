import { appPath } from "./paths";
import { html, nothing } from "lit";
import { hasScore, isFlagged } from "../shared/games";
import type { Game } from "../shared/types";
import { dayHeading } from "./format";
import { lang, t } from "./store";
import { emptyState, gameStatusTag, logo, matchLink, resultBadge, showMoreButton } from "./templates";

export function teamResultList(games: Game[], teamId: number, today: string, limit: number, onMore: () => void) {
  if (!games.length) return emptyState(t("noResults"));

  return html`<div class="team-results">
    <p class="muted small team-results-note" id="team-score-order">${t("teamScoreOrder")}</p>
    <ul class="list" aria-label=${t("results")} aria-describedby="team-score-order">
      ${games.slice(-limit).reverse().map((game) => {
        const home = game.home.teamId === teamId;
        const [team, opponent] = home ? [game.home, game.away] : [game.away, game.home];
        const date = dayHeading(game.date, lang.get(), { today: t("today"), tomorrow: t("tomorrow") }, today);
        const [, month, day] = game.date.split("-");
        const scored = hasScore(game);
        return html`<li class="game team-result" data-testid="game">
          ${matchLink(game, `${t("game")} · ${game.home.team} – ${game.away.team} · ${date}`)}
          <time class="team-result-date" datetime=${game.date} title=${date}>${Number(day)}/${Number(month)}</time>
          <div class="team-result-opponent">
            ${logo(opponent.clubId, opponent.logo, opponent.club || opponent.team, 22)}
            <div class="team-result-details">
              <a class="team-result-name" href=${appPath(`/team/${opponent.teamId}`)}>${opponent.team}</a>
              <div class="team-result-meta">
                ${t(home ? "home" : "awayGame")} · <a class="game-series" href=${appPath(`/series/${game.seriesId}`)}>${game.seriesShort || game.series}</a>
              </div>
              ${team.forfeit || opponent.forfeit
                ? html`<div class="team-result-meta">${t("forfeit")}: ${[team, opponent].filter((side) => side.forfeit).map((side) => side.team).join(" · ")}</div>`
                : nothing}
            </div>
          </div>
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
