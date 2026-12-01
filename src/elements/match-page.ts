import { appPath } from "../paths";
import { html, nothing } from "lit";
import { address, hasScore, mapsUrl, meetings } from "../../shared/games";
import type { Game, SeriesDetail, Side, Standing, Venue } from "../../shared/types";
import { Data, api } from "../data";
import { dayHeading, scoringMargin, shortDate } from "../format";
import { LOCALES } from "../i18n";
import { commonOpponents } from "../match-opponents";
import { getParam, setParam, setTitle, visibleLimit } from "../router";
import { lang, t } from "../store";
import { awaitData, emptyState, formBadges, gameList, gameStatusTag, icons, kit, logo, matchupStats, scoreOutcome } from "../templates";
import { AppElement } from "./base";

function teamKit(side: Side, role: "home" | "away") {
  return html`<div class="match-kit-${role}">
    <p class="match-kit-team">${side.team}</p>
    <dl class="match-kit">
      <div><dt>${t("jersey")}</dt><dd>${side.jersey ? kit(side.jersey) : t("kitNotListed")}</dd></div>
      <div><dt>${t("shorts")}</dt><dd>${side.shorts ? kit(side.shorts) : t("kitNotListed")}</dd></div>
    </dl>
  </div>`;
}

export class MatchPage extends AppElement {
  static properties = {
    seriesId: { type: Number, attribute: "series-id" },
    gameId: { type: Number, attribute: "game-id" },
  };

  seriesId = 0;
  gameId = 0;
  private data = new Data<SeriesDetail>(this);

  private venueMap({ lat, lng }: Venue) {
    if (!navigator.onLine || lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) return nothing;
    const bbox = [lng - 0.0044, lat - 0.002, lng + 0.0044, lat + 0.002].map((value) => value.toFixed(5)).join(",");
    const params = new URLSearchParams({ bbox, layer: "mapnik", marker: `${lat},${lng}` });
    const active = getParam("map") === "interactive";
    return html`<div class="venue-map-actions">
        <button type="button" class="button" aria-controls="venue-map"
          @click=${() => setParam("map", active ? null : "interactive")}>
          ${t(active ? "venueMapExit" : "venueMapInteract")}
        </button>
      </div>
      <iframe id="venue-map" class="venue-map" title=${t("venueMap")} loading="lazy" ?inert=${!active}
        src=${`https://www.openstreetmap.org/export/embed.html?${params}`}></iframe>`;
  }

  render() {
    const d = this.data.use(api.series(this.seriesId));
    const game = d.state === "ready" ? d.data.games.find((g) => g.id === this.gameId) : undefined;
    setTitle(game ? `${game.home.team} – ${game.away.team}` : null);
    return html`<div class="page">
      ${awaitData(d, (detail) =>
        game
          ? this.view(detail, game)
          : html`<div class="state"><p>${t("notFound")}</p><a class="button" href=${appPath(`/series/${this.seriesId}`)}>${detail.series.name}</a></div>`,
      )}
    </div>`;
  }

  private side(s: Side, opponent: Side, standing: Standing | undefined, align: "home" | "away", played: boolean) {
    return html`<div class="board-side board-${align}">
      ${logo(s.clubId, s.logo, s.club || s.team, 48)}
      <div class="board-identity">
        <span class="board-role">${t(align === "home" ? "home" : "awayGame")}</span>
        <a class="board-team" href=${appPath(`/team/${s.teamId}`)}>${s.team}</a>
        ${s.clubId && s.club && !s.team.startsWith(s.club) ? html`<a class="board-club" href=${appPath(`/club/${s.clubId}`)}>${s.club}</a>` : nothing}
        ${standing ? html`<span class="board-standing">${t("currentRank")} #${standing.position} · ${standing.points} ${t("pointsShort").toLowerCase()}</span>` : nothing}
        ${standing && standing.played > 0 ? html`<span class="board-record">
          ${t("winLossRecord", { wins: String(standing.wins), losses: String(standing.losses) })}
          ${standing.draws ? html` · ${standing.draws}${t("resultDraw")}` : nothing}
          ${standing.forfeits ? html` · ${t(standing.forfeits === 1 ? "oneForfeit" : "forfeitCount", { n: String(standing.forfeits) })}` : nothing}
        </span>` : nothing}
        ${standing?.form.length ? html`<span class="board-form"><span>${t("form")}</span>${formBadges(standing.form)}</span>` : nothing}
      </div>
      ${played || s.forfeit ? html`<div class="board-result">
        ${played ? html`<span class="board-score">${s.score}</span>` : nothing}
        ${s.forfeit ? html`<span class="tag tag-warn">${t("forfeit")}</span>` : played && !opponent.forfeit ? scoreOutcome(s.score, opponent.score) : nothing}
      </div>` : nothing}
    </div>`;
  }

  private view({ series, standings, games }: SeriesDetail, game: Game) {
    const byTeam = new Map(standings.map((r) => [r.teamId, r]));
    const played = hasScore(game);
    const h2h = meetings(game, games).filter((g) => g.id !== game.id);
    const limit = visibleLimit(50);
    const kitsOpen = getParam("kits") === "open";
    const maps = mapsUrl(game);
    const addr = address(game);
    const time = game.status === "scheduled" || played ? game.time : null;
    return html`
      <header class="series-head">
        <h1 class="visually-hidden">${game.home.team} – ${game.away.team}</h1>
        <p class="eyebrow">
          <a href=${appPath(`/series/${series.id}`)}>${series.name}</a>${game.round ? html`<span aria-hidden="true"> · </span>${t("round")} ${game.round}` : nothing}
        </p>
        <p class="match-date">
          ${dayHeading(game.date, lang.get(), { today: t("today"), tomorrow: t("tomorrow") })}
          ${time ? html`· <time datetime=${game.date + "T" + time}>${time}</time>` : nothing}
        </p>
      </header>

      <section class="board" data-testid="scoreboard">
        ${!played && game.status !== "scheduled" ? html`<div class="board-status">
          ${game.status === "played" ? t("scoreUnavailable") : gameStatusTag(game)}
        </div>` : nothing}
        ${this.side(game.home, game.away, byTeam.get(game.home.teamId), "home", played)}
        ${this.side(game.away, game.home, byTeam.get(game.away.teamId), "away", played)}
      </section>

      <div class="facts">
        ${this.venueMap(game.venue)}
        ${addr || game.ref ? html`<dl class="match-facts">
          ${addr ? html`<div class="fact">
            <dt>${t("venue")}</dt>
            <dd>
              ${addr}
              ${maps ? html`<a href=${maps} target="_blank" rel="noopener" class="fact-link" data-testid="directions">${t("directions")} ↗</a>` : nothing}
            </dd>
          </div>` : nothing}
          ${game.ref ? html`<div class="fact"><dt>${t("gameNo")}</dt><dd>${game.ref}</dd></div>` : nothing}
        </dl>` : nothing}
        <details class="match-kits" data-testid="match-kits" ?open=${kitsOpen}>
          <summary @click=${(event: MouseEvent) => {
            event.preventDefault();
            setParam("kits", kitsOpen ? null : "open");
          }}><span>${t("kitColours")}</span>${icons.chevron()}</summary>
          <div class="match-kit-pair">${teamKit(game.home, "home")}${teamKit(game.away, "away")}</div>
        </details>
      </div>

      ${matchupStats(game, games)}

      <section class="group" data-testid="head-to-head">
        <h2 class="group-title">${t("headToHead")}</h2>
        ${gameList({
          games: h2h,
          showOutcomes: true,
          order: "asc",
          empty: t("firstMeeting"),
          showSeries: false,
          limit,
          onMore: () => setParam("limit", String(limit + 50)),
        })}
      </section>
      ${this.opponentComparison(game, games)}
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
                <th scope="col">${match.home.team}</th>
                <th scope="col">${match.away.team}</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map(({ opponent, home, away }) => html`<tr>
                <th scope="row"><a class="team-link" href=${appPath(`/team/${opponent.teamId}`)}>${opponent.team}</a></th>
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
