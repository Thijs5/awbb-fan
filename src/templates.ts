import { appPath } from "./paths";
// Stateless UI pieces as lit-html template functions.

import { html, nothing, svg, type TemplateResult } from "lit";
import { ifDefined } from "lit/directives/if-defined.js";
import type { Club, Game, Side, Standing } from "../shared/types";
import type { Loadable } from "./data";
import { parseColours } from "../shared/colors";
import { isFlagged, mapsUrl, previousMeeting } from "../shared/games";
import { belgianToday, dayHeading, shortDate } from "./format";
import { kitColourLabel } from "./kit-colours";
import { lang, t } from "./store";

// ---------- logo ----------

/** Club logo: prebuilt static WebP → server /img fallback → initials. */
export function logo(clubId: number | null, src: string | null, name: string, size = 28) {
  return html`<club-logo .clubId=${clubId} .src=${src} .name=${name} .size=${size}></club-logo>`;
}

// ---------- icons ----------

const svgIcon = (body: TemplateResult, size = 22) =>
  html`<svg viewBox="0 0 24 24" width=${size} height=${size} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

const STAR = "M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z";

export const icons = {
  star: (filled = false) =>
    html`<svg class="star" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d=${STAR} fill=${filled ? "currentColor" : "none"} stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" /></svg>`,
  home: () => svgIcon(svg`<path d=${STAR} />`),
  clubs: () => svgIcon(svg`<path d="M12 3 4.5 6v5.5c0 4.4 3.1 8.1 7.5 9.5 4.4-1.4 7.5-5.1 7.5-9.5V6z" />`),
  trophy: () =>
    svgIcon(svg`<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.5a3 3 0 0 0 3.5 4M16 6h3.5a3 3 0 0 1-3.5 4M12 13v4M8.5 20.5h7M10 17h4l.5 3.5h-5z" />`),
  chevron: () =>
    html`<svg class="chevron" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m9 6 6 6-6 6" /></svg>`,
  search: () => svgIcon(svg`<circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" />`, 18),
  sun: () => svgIcon(svg`<circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />`, 18),
  moon: () => svgIcon(svg`<path d="M20.5 15.3A9 9 0 0 1 8.7 3.5a9 9 0 1 0 11.8 11.8z" />`, 18),
  calendar: () => svgIcon(svg`<rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" />`),
  ball: () =>
    html`<svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true" class="ball">
      <circle cx="16" cy="16" r="14" fill="var(--accent)" />
      <g fill="none" stroke="var(--ball-lines)" stroke-width="1.6">
        <path d="M2 16h28M16 2v28" />
        <path d="M6.2 6.2c4.3 4.3 4.3 15.3 0 19.6M25.8 6.2c-4.3 4.3-4.3 15.3 0 19.6" />
      </g>
    </svg>`,
};

// ---------- headings and directory rows ----------

export function clubHeading(club: { id: number | null; logo: string | null; name: string }, title: TemplateResult, details: TemplateResult) {
  return html`<header class="club-head">
    ${logo(club.id, club.logo, club.name, 64)}
    <div class="club-head-text">${title}${details}</div>
  </header>`;
}

export function linkedRow({
  href, title, subtitle, leading, trailing = icons.chevron(), compact = false, testId,
}: {
  href: string;
  title: string | TemplateResult;
  subtitle?: string;
  leading?: TemplateResult;
  trailing?: TemplateResult | typeof nothing;
  compact?: boolean;
  testId?: string;
}) {
  return html`<a href=${appPath(href)} class=${compact ? "row row-compact" : "row"} data-testid=${ifDefined(testId)}>
    ${leading ?? nothing}
    <span class="row-text">
      <span class="row-title">${title}</span>
      ${subtitle !== undefined ? html`<span class="row-sub">${subtitle}</span>` : nothing}
    </span>
    ${trailing}
  </a>`;
}

export function clubRowLink(club: Club, testId: string, trailing?: TemplateResult | typeof nothing) {
  return linkedRow({
    href: `/club/${club.id}`,
    title: club.name,
    subtitle: [club.city, club.league === club.city ? "" : club.league].filter(Boolean).join(" · "),
    leading: logo(club.id, club.logo, club.name, 36),
    trailing,
    testId,
  });
}

export function favouriteAction(active: boolean, toggle: () => void, kind: "club" | "team" = "club") {
  return html`<div class="club-actions">
    ${active
      ? html`<span class="fav-badge" data-testid="fav-badge">${icons.star(true)} ${t(kind === "team" ? "teamSaved" : "isFavourite")}</span>
          <button type="button" class="link-button" @click=${toggle} data-testid="remove-favourite">${t("removeFavourite")}</button>`
      : html`<button type="button" class="button" @click=${toggle} data-testid="set-favourite">${icons.star()} ${t(kind === "team" ? "saveTeam" : "setFavourite")}</button>`}
  </div>`;
}

// ---------- loading / error ----------

export function awaitData<T>(data: Loadable<T>, ready: (d: T) => unknown) {
  if (data.state === "loading") {
    return html`<div class="state" role="status" aria-live="polite"><span class="spinner" aria-hidden="true"></span><span>${t("loading")}</span></div>`;
  }
  if (data.state === "error") {
    return html`<div class="state state-error" role="alert">
      <p>${data.notFound ? t("notFound") : t("loadError")}</p>
      ${data.notFound
        ? html`<a class="button" href=${appPath("/")}>${t("backHome")}</a>`
        : html`<button class="button" @click=${data.retry}>${t("retry")}</button>`}
    </div>`;
  }
  return ready(data.data);
}

// ---------- segmented control & chips ----------

export interface Option<T> {
  value: T;
  label: string;
  count?: number;
}

function filterChip(label: string, active: boolean, onClick: () => void) {
  return html`<button class=${active ? "chip is-active" : "chip"} aria-pressed=${active} @click=${onClick}>${label}</button>`;
}

export function segmented<T extends string>(label: string, value: T, options: Option<T>[], onChange: (v: T) => void) {
  return html`<div class="segmented" role="tablist" aria-label=${label}>
    ${options.map(
      (o) => html`<button role="tab" aria-selected=${o.value === value ? "true" : "false"} class=${o.value === value ? "is-active" : ""} @click=${() => onChange(o.value)}>
        ${o.label}${o.count !== undefined ? html`<span class="count">${o.count}</span>` : nothing}
      </button>`,
    )}
  </div>`;
}

export function chips<T>(label: string, value: T | null, options: Option<T | null>[], onChange: (v: T | null) => void) {
  return html`<div class="chips" role="group" aria-label=${label}>
    ${options.map((o) => filterChip(o.label, o.value === value, () => onChange(o.value)))}
  </div>`;
}

/** Toggle chips: any number can be on; the "all" chip clears the selection. */
export function multiChips<T>(label: string, allLabel: string, selected: T[], options: Option<T>[], onChange: (v: T[]) => void) {
  const toggle = (v: T) => onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  return html`<div class="chips" role="group" aria-label=${label}>
    ${filterChip(allLabel, selected.length === 0, () => onChange([]))}
    ${options.map((o) => filterChip(o.label, selected.includes(o.value), () => toggle(o.value)))}
  </div>`;
}

export const emptyState = (message: string) => html`<p class="empty">${message}</p>`;
export const showMoreButton = (onMore: () => void) =>
  html`<button class="button button-wide" @click=${onMore}>${t("showMore")}</button>`;

export function searchField(value: string, placeholder: string, onInput: (v: string) => void) {
  return html`<label class="search">
    ${icons.search()}
    <input
      type="search"
      .value=${value}
      @input=${(e: Event) => onInput((e.target as HTMLInputElement).value)}
      placeholder=${placeholder}
      aria-label=${placeholder}
      autocomplete="off"
      enterkeyhint="search"
    />
  </label>`;
}

/** Accent-insensitive matching for search. */
export const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

// ---------- games ----------

/** Highlight: clubs (club pages, favourites) or one team (team and match pages). */
export interface Focus {
  clubIds?: number[];
  teamId?: number | null;
}

const isFocus = (side: Side, f: Focus) =>
  f.teamId ? side.teamId === f.teamId : side.clubId !== null && !!f.clubIds?.includes(side.clubId);

export function matchLink(game: Game, label = `${game.home.team} – ${game.away.team}`) {
  return html`<a class="game-link" href=${appPath(`/match/${game.seriesId}/${game.id}`)} aria-label=${label}></a>`;
}

export function gameStatusTag(game: Game) {
  return isFlagged(game)
    ? html`<span class="tag tag-warn">${t(game.status as "postponed" | "stopped" | "cancelled")}</span>`
    : nothing;
}

export function scoreOutcome(score: number | null, opposingScore: number | null) {
  if (score === null || opposingScore === null) return nothing;
  const outcome = score === opposingScore ? "draw" : score > opposingScore ? "won" : "lost";
  return html`<span class="score-outcome outcome-${outcome}">${t(outcome)}</span>`;
}

function teamLine(side: Side, other: Side, played: boolean, ours: boolean, showOutcomes: boolean) {
  const won = played && side.score !== null && other.score !== null && side.score > other.score;
  return html`<div class=${"team-line" + (won ? " is-winner" : "") + (ours ? " is-ours" : "")}>
    ${logo(side.clubId, side.logo, side.club || side.team, 22)}
    <span class="team-name"
      ><a href=${appPath(`/team/${side.teamId}`)} class="team-link">${side.team}</a>${side.forfeit
        ? html`<span class="tag tag-quiet">${t("forfeit")}</span>`
        : nothing}</span
    >
    ${showOutcomes && played && !side.forfeit && !other.forfeit ? scoreOutcome(side.score, other.score) : nothing}
    ${played ? html`<span class="score">${side.score ?? "–"}</span>` : nothing}
  </div>`;
}

/** W/L badge from the point of view of the focused club/team, when it played this game. */
export function resultBadge(game: Game, focus: Focus) {
  const ours = isFocus(game.home, focus) ? game.home : isFocus(game.away, focus) ? game.away : null;
  const them = ours === game.home ? game.away : game.home;
  if (!ours || ours.score === null || them.score === null || ours.score === them.score) return nothing;
  const won = ours.score > them.score;
  return html`<span class=${"result " + (won ? "result-win" : "result-loss")} title=${won ? t("won") : t("lost")}>${won ? t("resultWin") : t("resultLoss")}</span>`;
}

/** "Précédent 24/10 : 40–47", scores in this card's home/away order. */
function previousLine(game: Game, prev: Game | null) {
  if (!prev) return nothing;
  const sameOrder = prev.home.teamId === game.home.teamId;
  const a = sameOrder ? prev.home.score : prev.away.score;
  const b = sameOrder ? prev.away.score : prev.home.score;
  return html`<div class="game-prev" data-testid="previous-meeting">
    ${t("previous")} ${shortDate(prev.date, lang.get())} · <span class="game-prev-score">${a}–${b}</span>
  </div>`;
}

export function gameCard(
  game: Game,
  opts: { focus?: Focus; showSeries?: boolean; timeColumn?: boolean; showOutcomes?: boolean; prev?: Game | null } = {},
) {
  const { focus = {}, showSeries = true, timeColumn = true, showOutcomes = false, prev = null } = opts;
  const played = game.status === "played";
  const flagged = isFlagged(game);
  const showLead = timeColumn && !(played && showOutcomes);
  const venue = [game.venue.name, game.venue.city].filter(Boolean).join(", ");
  const maps = mapsUrl(game);
  const lead = flagged
    ? gameStatusTag(game)
    : played
      ? resultBadge(game, focus)
      : (game.time ?? "–");
  return html`<article class=${"game" + (flagged ? " is-flagged" : "") + (showLead ? "" : " no-lead") + (showOutcomes ? " game-outcomes" : "")} data-testid="game">
    ${matchLink(game)}
    ${showLead ? html`<div class="game-time">${lead}</div>` : nothing}
    <div class="game-teams">
      ${teamLine(game.home, game.away, played, isFocus(game.home, focus), showOutcomes)}
      ${teamLine(game.away, game.home, played, isFocus(game.away, focus), showOutcomes)}
      <div class="game-meta">
        ${showSeries ? html`<a class="game-series" href=${appPath(`/series/${game.seriesId}`)}>${game.seriesShort}</a>` : nothing}
        ${venue
          ? maps
            ? html`<a class="game-venue" href=${maps} target="_blank" rel="noopener">${venue}</a>`
            : html`<span class="game-venue">${venue}</span>`
          : nothing}
      </div>
      ${previousLine(game, prev)}
    </div>
  </article>`;
}

/** Games grouped by day. `limit` is controlled by the caller ("show more"). */
export function gameList(opts: {
  games: Game[];
  focus?: Focus;
  order: "asc" | "desc";
  empty: string;
  showSeries?: boolean;
  /** Results lists without a club context have nothing to show in the left column. */
  timeColumn?: boolean;
  showOutcomes?: boolean;
  /** Games to look for previous meetings in (defaults to `games`). */
  pool?: Game[];
  limit: number;
  onMore: () => void;
}) {
  const { games, focus, order, empty, showSeries = true, timeColumn = true, showOutcomes = false, pool = games, limit, onMore } = opts;
  if (!games.length) return emptyState(empty);
  const today = belgianToday();
  const sorted = order === "asc" ? games : [...games].reverse();
  const days: [string, Game[]][] = [];
  for (const g of sorted.slice(0, limit)) {
    const last = days[days.length - 1];
    if (last && last[0] === g.date) last[1].push(g);
    else days.push([g.date, [g]]);
  }
  return html`<div class="game-list">
    ${days.map(
      ([date, list]) => html`<section class="day">
        <h3 class="day-heading">${dayHeading(date, lang.get(), { today: t("today"), tomorrow: t("tomorrow") }, today)}</h3>
        <div class="day-games">
          ${list.map((g) => gameCard(g, { focus, showSeries, timeColumn, showOutcomes, prev: previousMeeting(g, pool) }))}
        </div>
      </section>`,
    )}
    ${sorted.length > limit ? showMoreButton(onMore) : nothing}
  </div>`;
}

// ---------- kit colours ----------

/** "● Bleu" with drawn colour dots (no emoji in the UI). */
export function kit(text: string | null) {
  if (!text) return nothing;
  const colours = parseColours(text);
  return html`<span class="kit"
    >${colours.map((c) => html`<span class="swatch swatch-${c}" aria-hidden="true"></span>`)}<span>${kitColourLabel(text, lang.get(), colours)}</span></span
  >`;
}

// ---------- standings ----------

export function standingsTable(rows: Standing[], focus: Focus = {}) {
  if (!rows.length) return emptyState(t("noRanking"));
  const ours = (r: Standing) => (focus.teamId ? r.teamId === focus.teamId : r.clubId !== null && !!focus.clubIds?.includes(r.clubId));
  return html`<div class="table-wrap">
    <table class="standings">
      <thead>
        <tr>
          <th class="c-pos" scope="col">${t("pos")}</th>
          <th class="c-team" scope="col">${t("team")}</th>
          <th class="c-num" scope="col">${t("playedShort")}</th>
          <th class="c-num" scope="col">${t("winsShort")}</th>
          <th class="c-num" scope="col">${t("lossesShort")}</th>
          <th class="c-num c-wide" scope="col">${t("diffShort")}</th>
          <th class="c-form c-wide" scope="col">${t("form")}</th>
          <th class="c-num c-pts" scope="col">${t("pointsShort")}</th>
        </tr>
      </thead>
      <tbody>
        ${rows.map((r) => {
          const diff = r.pointsFor - r.pointsAgainst;
          return html`<tr class=${ours(r) ? "is-ours" : ""}>
            <td class="c-pos">${r.position}</td>
            <td class="c-team">
              <span class="team-cell">
                ${logo(r.clubId, r.logo, r.team, 22)}
                <a href=${appPath(`/team/${r.teamId}`)} class="team-link">${r.team}</a>
              </span>
            </td>
            <td class="c-num">${r.played}</td>
            <td class="c-num">${r.wins}</td>
            <td class="c-num">${r.losses}</td>
            <td class="c-num c-wide">${diff > 0 ? `+${diff}` : diff}</td>
            <td class="c-form c-wide"><span class="form">${r.form.map((f) => html`<span class="form-dot form-${f}" title=${f}></span>`)}</span></td>
            <td class="c-num c-pts">${r.points}</td>
          </tr>`;
        })}
      </tbody>
    </table>
  </div>`;
}
