import { html, nothing } from "lit";
import { address, hasScore, isFlagged, mapsUrl, meetings } from "../../shared/games";
import type { Game, SeriesDetail, Side, Standing } from "../../shared/types";
import { Data, api } from "../data";
import { dayHeading } from "../format";
import { setTitle } from "../router";
import { lang, t } from "../store";
import { awaitData, gameList, kit, logo } from "../templates";
import { AppElement } from "./base";

/** One colour when shirt and shorts match, else "shirt / shorts". */
function kitOf(s: Side) {
  if (!s.jersey && !s.shorts) return html`<span class="muted">–</span>`;
  if (!s.shorts || !s.jersey || s.jersey.toLowerCase() === s.shorts.toLowerCase()) return kit(s.jersey ?? s.shorts);
  return html`${kit(s.jersey)}<span class="kit-sep" aria-hidden="true">/</span>${kit(s.shorts)}`;
}

export class MatchPage extends AppElement {
  static properties = {
    seriesId: { type: Number, attribute: "series-id" },
    gameId: { type: Number, attribute: "game-id" },
  };

  seriesId = 0;
  gameId = 0;
  private data = new Data<SeriesDetail>(this);

  render() {
    const d = this.data.use(api.series(this.seriesId));
    const game = d.state === "ready" ? d.data.games.find((g) => g.id === this.gameId) : undefined;
    setTitle(game ? `${game.home.team} – ${game.away.team}` : null);
    return html`<div class="page">
      ${awaitData(d, (detail) =>
        game
          ? this.view(detail, game)
          : html`<div class="state"><p>${t("notFound")}</p><a class="button" href="/series/${this.seriesId}">${detail.series.name}</a></div>`,
      )}
    </div>`;
  }

  private side(s: Side, standing: Standing | undefined, align: "home" | "away") {
    return html`<div class="board-side board-${align}">
      ${logo(s.clubId, s.logo, s.club || s.team, 56)}
      <a class="board-team" href="/team/${s.teamId}">${s.team}</a>
      ${s.clubId && s.club && !s.team.startsWith(s.club) ? html`<a class="board-club" href="/club/${s.clubId}">${s.club}</a>` : nothing}
      ${standing ? html`<span class="board-standing">#${standing.position} · ${standing.points} ${t("pointsShort").toLowerCase()}</span>` : nothing}
    </div>`;
  }

  private view({ series, standings, games }: SeriesDetail, game: Game) {
    const byTeam = new Map(standings.map((r) => [r.teamId, r]));
    const played = hasScore(game);
    const h2h = meetings(game, games).filter((g) => g.id !== game.id);
    const maps = mapsUrl(game);
    const addr = address(game);
    const homeWon = played && game.home.score! > game.away.score!;
    const awayWon = played && game.away.score! > game.home.score!;

    return html`
      <header class="series-head">
        <p class="eyebrow">
          <a href="/series/${series.id}">${series.name}</a>${game.round ? html`<span aria-hidden="true"> · </span>${t("round")} ${game.round}` : nothing}
        </p>
        <p class="match-date">${dayHeading(game.date, lang.get(), { today: t("today"), tomorrow: t("tomorrow") })}${played && game.time ? ` · ${game.time}` : ""}</p>
      </header>

      <section class="board" data-testid="scoreboard">
        ${this.side(game.home, byTeam.get(game.home.teamId), "home")}
        <div class="board-centre">
          ${played
            ? html`<span class="board-score"><span class=${homeWon ? "is-winner" : ""}>${game.home.score}</span><span class="board-dash">–</span><span class=${awayWon ? "is-winner" : ""}>${game.away.score}</span></span>`
            : html`<span class="board-time">${game.time ?? "–"}</span>`}
          ${isFlagged(game) ? html`<span class="tag tag-warn">${t(game.status as "postponed")}</span>` : nothing}
          ${game.home.forfeit || game.away.forfeit ? html`<span class="tag tag-quiet">${t("forfeit")}</span>` : nothing}
        </div>
        ${this.side(game.away, byTeam.get(game.away.teamId), "away")}
      </section>

      <dl class="facts">
        ${addr
          ? html`<div class="fact">
              <dt>${t("venue")}</dt>
              <dd>
                ${addr}
                ${maps ? html`<a href=${maps} target="_blank" rel="noopener" class="fact-link" data-testid="directions">${t("directions")} ↗</a>` : nothing}
              </dd>
            </div>`
          : nothing}
        ${game.home.jersey || game.home.shorts || game.away.jersey || game.away.shorts
          ? html`<div class="fact">
              <dt>${t("kits")}</dt>
              <dd class="kits">
                ${[game.home, game.away].map((s, i) => html`<span class="kit-team">${i === 0 ? t("home") : t("away")} ${kitOf(s)}</span>`)}
              </dd>
            </div>`
          : nothing}
        ${game.ref ? html`<div class="fact"><dt>${t("gameNo")}</dt><dd>${game.ref}</dd></div>` : nothing}
      </dl>

      <section class="group" data-testid="head-to-head">
        <h2 class="group-title">${t("headToHead")}</h2>
        ${gameList({
          games: h2h,
          // win/loss badges from the home team's point of view
          focus: { teamId: game.home.teamId },
          order: "asc",
          empty: t("firstMeeting"),
          showSeries: false,
          limit: 50,
          onMore: () => {},
        })}
      </section>
    `;
  }
}

customElements.define("match-page", MatchPage);
