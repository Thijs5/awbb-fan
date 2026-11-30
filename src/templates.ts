// Stateless UI pieces as lit-html template functions.

import { html, nothing, svg, type TemplateResult } from "lit";
import type { Game, Side, Standing } from "../shared/types";
import type { Loadable } from "./data";
import { belgianToday, dayHeading } from "./format";
import { lang, t } from "./store";

// ---------- logo ----------

/** Club logo: prebuilt static WebP → worker /img fallback → initials. */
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

// ---------- loading / error ----------

export function awaitData<T>(data: Loadable<T>, ready: (d: T) => unknown) {
  if (data.state === "loading") {
    return html`<div class="state" role="status" aria-live="polite"><span class="spinner" aria-hidden="true"></span><span>${t("loading")}</span></div>`;
  }
  if (data.state === "error") {
    return html`<div class="state state-error" role="alert">
      <p>${data.notFound ? t("notFound") : t("loadError")}</p>
      ${data.notFound
        ? html`<a class="button" href="/">${t("backHome")}</a>`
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
    ${options.map(
      (o) => html`<button class=${"chip" + (o.value === value ? " is-active" : "")} aria-pressed=${o.value === value ? "true" : "false"} @click=${() => onChange(o.value)}>${o.label}</button>`,
    )}
  </div>`;
}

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

function teamLine(side: Side, other: Side, played: boolean, ours: boolean) {
  const won = played && side.score !== null && other.score !== null && side.score > other.score;
  return html`<div class=${"team-line" + (won ? " is-winner" : "") + (ours ? " is-ours" : "")}>
    ${logo(side.clubId, side.logo, side.club || side.team, 22)}
    <span class="team-name">${side.team}${side.forfeit ? html`<span class="tag tag-quiet">${t("forfeit")}</span>` : nothing}</span>
    ${played ? html`<span class="score">${side.score ?? "–"}</span>` : nothing}
  </div>`;
}

/** W/L badge from the point of view of `clubId`, when it played this game. */
function resultBadge(game: Game, clubId: number | null) {
  const ours = game.home.clubId === clubId ? game.home : game.away.clubId === clubId ? game.away : null;
  const them = ours === game.home ? game.away : game.home;
  if (!ours || ours.score === null || them.score === null || ours.score === them.score) return nothing;
  const won = ours.score > them.score;
  return html`<span class=${"result " + (won ? "result-win" : "result-loss")} title=${won ? t("won") : t("lost")}>${won ? t("resultWin") : t("resultLoss")}</span>`;
}

export function gameCard(game: Game, clubId: number | null, showSeries = true, timeColumn = true) {
  const played = game.status === "played";
  const flagged = game.status === "postponed" || game.status === "cancelled" || game.status === "stopped";
  const venue = [game.venue.name, game.venue.city].filter(Boolean).join(", ");
  const lead = flagged
    ? html`<span class="tag tag-warn">${t(game.status as "postponed")}</span>`
    : played
      ? resultBadge(game, clubId)
      : (game.time ?? "–");
  return html`<a href="/series/${game.seriesId}" class=${"game" + (flagged ? " is-flagged" : "") + (timeColumn ? "" : " no-lead")} data-testid="game">
    ${timeColumn ? html`<div class="game-time">${lead}</div>` : nothing}
    <div class="game-teams">
      ${teamLine(game.home, game.away, played, !!clubId && game.home.clubId === clubId)}
      ${teamLine(game.away, game.home, played, !!clubId && game.away.clubId === clubId)}
      <div class="game-meta">
        ${showSeries ? html`<span class="game-series">${game.seriesShort}</span>` : nothing}
        ${venue ? html`<span class="game-venue">${venue}</span>` : nothing}
      </div>
    </div>
  </a>`;
}

/** Games grouped by day. `limit` is controlled by the caller ("show more"). */
export function gameList(opts: {
  games: Game[];
  clubId: number | null;
  order: "asc" | "desc";
  empty: string;
  showSeries?: boolean;
  /** Results lists without a club context have nothing to show in the left column. */
  timeColumn?: boolean;
  limit: number;
  onMore: () => void;
}) {
  const { games, clubId, order, empty, showSeries = true, timeColumn = true, limit, onMore } = opts;
  if (!games.length) return html`<p class="empty">${empty}</p>`;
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
        <div class="day-games">${list.map((g) => gameCard(g, clubId, showSeries, timeColumn))}</div>
      </section>`,
    )}
    ${sorted.length > limit ? html`<button class="button button-wide" @click=${onMore}>${t("showMore")}</button>` : nothing}
  </div>`;
}

// ---------- standings ----------

export function standingsTable(rows: Standing[], clubId: number | null) {
  if (!rows.length) return html`<p class="empty">${t("noRanking")}</p>`;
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
          return html`<tr class=${clubId && r.clubId === clubId ? "is-ours" : ""}>
            <td class="c-pos">${r.position}</td>
            <td class="c-team">
              <span class="team-cell">
                ${logo(r.clubId, r.logo, r.team, 22)}
                ${r.clubId ? html`<a href="/club/${r.clubId}" class="team-link">${r.team}</a>` : html`<span>${r.team}</span>`}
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

// ---------- calendar subscription ----------

export function calendarCard(path: string, teamName: string | null, copied: boolean, onCopy: (url: string) => void) {
  const sep = path.includes("?") ? "&" : "?";
  const https = `${location.origin}${path}${sep}lang=${lang.get()}`;
  const webcal = https.replace(/^https?:/, "webcal:");
  return html`<aside class="calendar-card" aria-labelledby="cal-title">
    <div class="calendar-icon" aria-hidden="true">${icons.calendar()}</div>
    <div class="calendar-body">
      <h2 id="cal-title">${t("calendarTitle")}</h2>
      <p>${t("calendarText")} ${teamName ? t("calendarTextTeam", { team: teamName }) : nothing}</p>
      <div class="calendar-actions">
        <a class="button button-primary" href=${webcal} data-testid="subscribe">${t("subscribe")}</a>
        <button class="button" @click=${() => onCopy(https)} data-testid="copy-link">${copied ? t("copied") : t("copyLink")}</button>
      </div>
      <p class="hint">${t("calendarHelp")}</p>
    </div>
  </aside>`;
}
