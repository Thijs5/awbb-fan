import { appPath, idAttribute } from "../paths";
import { html, nothing } from "lit";
import { address, directionsUrl, hasScore, isWinningSide, meetings } from "../../shared/games";
import type { Game, SeriesDetail, Side, Standing, Venue, Id } from "../../shared/types";
import { Data, api } from "../data";
import { clubDisplayName, matchName, sideName } from "../favourite-names";
import { dayHeading, scoringMargin, shortDate } from "../format";
import { LOCALES } from "../i18n";
import { commonOpponents } from "../match-opponents";
import { getParam, setParam, setTitle, visibleLimit } from "../router";
import { lang, t } from "../store";
import { awaitData, emptyState, formBadges, gameList, gameStatusTag, kitSwatches, logo, matchupStats, scoreOutcome, shareMatchButton } from "../templates";
import { AppElement } from "./base";
import "./calendar-feed";
import "./copy-button";
import "./venue-map";

export class MatchPage extends AppElement {
  static properties = {
    seriesId: { attribute: "series-id", converter: idAttribute },
    gameId: { attribute: "game-id", converter: idAttribute },
  };

  seriesId: Id = 0;
  gameId: Id = 0;
  private data = new Data<SeriesDetail>(this);

  private venueMap({ lat, lng }: Venue) {
    if (!navigator.onLine || lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) return nothing;
    return html`<venue-map class="venue-map-panel" .lat=${lat} .lng=${lng}></venue-map>`;
  }

  render() {
    const d = this.data.use(api.series(this.seriesId));
    const game = d.state === "ready" ? d.data.games.find((g) => g.id === this.gameId) : undefined;
    setTitle(game ? matchName(game) : null);
    return html`<div class="page">
      ${awaitData(d, (detail) =>
        game
          ? this.view(detail, game)
          : html`<div class="state"><p>${t("notFound")}</p><a class="button" href=${appPath(`/series/${this.seriesId}`)}>${detail.series.name}</a></div>`,
      )}
    </div>`;
  }

  private side(s: Side, opponent: Side, standing: Standing | undefined, align: "home" | "away", played: boolean) {
    const showResult = played || s.forfeit;
    const name = sideName(s);
    const club = clubDisplayName(s.clubId, s.club);
    return html`<div class=${`board-side board-${align}` + (played && isWinningSide(s, opponent) ? " is-winner" : "")}>
      <div class="board-crest">
        ${logo(s.clubId, s.logo, club || name, 48)}
        ${kitSwatches(s.jersey, s.shorts)}
      </div>
      <div class="board-identity">
        <span class="board-role">${t(align === "home" ? "home" : "awayGame")}</span>
        <a class="board-team" href=${appPath(`/team/${s.teamId}`)}>${name}</a>
        ${s.clubId && club && !name.startsWith(club) ? html`<a class="board-club" href=${appPath(`/club/${s.clubId}`)}>${club}</a>` : nothing}
        ${standing ? html`<div class="board-context">
          <span class="board-standing"><span class="visually-hidden">${t("currentRank")} </span>#${standing.position} · ${standing.points} ${t("pointsShort").toLowerCase()}</span>
          ${standing.form.length ? formBadges(standing.form, name) : nothing}
        </div>` : nothing}
      </div>
      ${showResult ? html`<div class="board-result">
        ${played ? html`<span class=${isWinningSide(opponent, s) ? "board-score is-loser" : "board-score"}>${s.score}</span>` : nothing}
        ${s.forfeit ? html`<span class="tag tag-warn">${t("forfeit")}</span>` : !opponent.forfeit ? scoreOutcome(s.score, opponent.score) : nothing}
      </div>` : nothing}
    </div>`;
  }

  private view({ series, standings, games }: SeriesDetail, game: Game) {
    const byTeam = new Map(standings.map((r) => [r.teamId, r]));
    const played = hasScore(game);
    const h2h = meetings(game, games).filter((g) => g.id !== game.id);
    const limit = visibleLimit(50);
    const maps = directionsUrl(game);
    const addr = address(game);
    const map = this.venueMap(game.venue);
    const time = game.status === "scheduled" || played ? game.time : null;
    return html`
      <header class="series-head match-heading">
        <div>
          <h1 class="visually-hidden">${matchName(game)}</h1>
          <p class="eyebrow">
            <a href=${appPath(`/series/${series.id}`)}>${series.name}</a>${game.round ? html`<span aria-hidden="true"> · </span>${t("round")} ${game.round}` : nothing}
          </p>
          <p class="match-date">
            ${dayHeading(game.date, lang.get(), { today: t("today"), tomorrow: t("tomorrow") })}
            ${time ? html`· <time datetime=${game.date + "T" + time}>${time}</time>` : nothing}
          </p>
        </div>
        ${shareMatchButton(location.href, maps)}
      </header>

      <section class="board" data-testid="scoreboard">
        ${!played && game.status !== "scheduled" ? html`<div class="board-status">
          ${game.status === "played" ? t("scoreUnavailable") : gameStatusTag(game)}
        </div>` : nothing}
        ${this.side(game.home, game.away, byTeam.get(game.home.teamId), "home", played)}
        ${this.side(game.away, game.home, byTeam.get(game.away.teamId), "away", played)}
      </section>

      ${maps || game.ref ? html`<div class="venue-card" data-testid="venue-card">
        <dl class="facts">
          ${game.ref ? html`<div class="fact fact-game-number">
            <dt>${t("gameNo")}</dt>
            <dd class="fact-reference">
              <span>${game.ref}</span>
              <copy-button .value=${game.ref} .label=${t("copyGameNo")} .copiedLabel=${t("gameNoCopied")} .iconOnly=${true}></copy-button>
            </dd>
          </div>` : nothing}
          ${maps ? html`<div class="fact">
            <dt>${t("venue")}</dt>
            <dd>
              ${addr}
              <a href=${maps} target="_blank" rel="noopener" class="fact-link" data-testid="directions">${t("directions")} ↗</a>
            </dd>
          </div>` : nothing}
        </dl>
        ${map}
      </div>` : nothing}

      <section class="group" data-testid="head-to-head">
        <h2 class="group-title">${t("headToHead")}</h2>
        ${gameList({
          games: h2h,
          dateInCard: true,
          standings,
          order: "asc",
          empty: t("firstMeeting"),
          showSeries: false,
          limit,
          onMore: () => setParam("limit", String(limit + 50)),
        })}
      </section>
      ${matchupStats(game, games)}
      ${this.opponentComparison(game, games)}
      <calendar-feed .path=${`/ics/game/${series.id}/${game.id}.ics`}
        .feedName=${matchName(game)} .description=${t("calendarTextGame")}></calendar-feed>
    `;
  }

  private opponentComparison(match: Game, games: Game[]) {
    const { rows, summary } = commonOpponents(match, games);
    const language = lang.get();
    const margin = new Intl.NumberFormat(LOCALES[language], { maximumFractionDigits: 1 });
    return html`<section class="group" aria-labelledby="common-opponents">
      <h2 class="group-title" id="common-opponents">${t("commonOpponents")}</h2>
      ${rows.length ? html`
        <p class="opponent-scope muted small" id="common-opponents-scope">${t("commonOpponentScope")}</p>
        <div class="table-wrap">
          <table class="opponent-table" aria-labelledby="common-opponents" aria-describedby="common-opponents-scope">
            <thead>
              <tr>
                <th scope="col">${t("opponent")}</th>
                <th scope="col">${sideName(match.home)}</th>
                <th scope="col">${sideName(match.away)}</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map(({ opponent, home, away }) => html`<tr>
                <th scope="row"><a class="team-link" href=${appPath(`/team/${opponent.teamId}`)}>${sideName(opponent)}</a></th>
                ${[home, away].map((results) => html`<td>
                  ${results.map((result) => html`<div class="opponent-result">
                    <div class="opponent-scoreline">
                      <a class="team-link opponent-score" href=${appPath(`/match/${match.seriesId}/${result.id}`)}>${result.scored}–${result.conceded}</a>
                      ${scoreOutcome(result.scored, result.conceded)}
                    </div>
                    <span class="opponent-venue">${t(result.atHome ? "home" : "awayGame")}</span>
                    <time datetime=${result.date}>${shortDate(result.date, language)}</time>
                  </div>`)}
                </td>`)}
              </tr>`)}
            </tbody>
            ${summary ? html`<tfoot><tr>
              <th scope="row">${t("commonOpponentMargin")}<span>${t("commonOpponentCount", { n: String(rows.length) })}</span></th>
              <td>${scoringMargin(summary.home, margin)}</td>
              <td>${scoringMargin(summary.away, margin)}</td>
            </tr></tfoot>` : nothing}
          </table>
        </div>` : emptyState(t("noCommonOpponents"))}
    </section>`;
  }
}

customElements.define("match-page", MatchPage);
