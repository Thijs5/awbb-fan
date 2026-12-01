import { appPath } from "./paths";
// Stateless UI pieces as lit-html template functions.

import { html, nothing, svg, type TemplateResult } from "lit";
import { ifDefined } from "lit/directives/if-defined.js";
import type { Club, FormByTeam, Game, Side, Standing } from "../shared/types";
import type { Loadable } from "./data";
import { parseColours } from "../shared/colors";
import { isFlagged, previousMeeting } from "../shared/games";
import { belgianToday, dayHeading, shortDate } from "./format";
import { LOCALES } from "./i18n";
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
  close: () => svgIcon(svg`<path d="m6 6 12 12M18 6 6 18" />`, 18),
  settings: () => svgIcon(svg`<path d="M10 3h4l.7 2.8 2 .9 2.5-1.3 2 3.5-2.1 2v2.2l2.1 2-2 3.5-2.5-1.3-2 .9-.7 2.8h-4l-.7-2.8-2-.9-2.5 1.3-2-3.5 2.1-2v-2.2l-2.1-2 2-3.5 2.5 1.3 2-.9z" /><circle cx="12" cy="12" r="3" />`, 20),
  sun: () => svgIcon(svg`<circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />`, 18),
  moon: () => svgIcon(svg`<path d="M20.5 15.3A9 9 0 0 1 8.7 3.5a9 9 0 1 0 11.8 11.8z" />`, 18),
  contrast: () => svgIcon(svg`<circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none" />`, 18),
  check: () => svgIcon(svg`<path d="m5 12 4 4L19 6" />`, 16),
  list: () => svgIcon(svg`<path d="M8 6h12M8 12h12M8 18h12M4 6h.1M4 12h.1M4 18h.1" />`, 20),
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

export function appNotice(text: string, actions?: TemplateResult, detail?: string) {
  return html`<div class="app-notice">
    <div role="status">${detail ? html`<strong>${text}</strong><p>${detail}</p>` : text}</div>
    ${actions ? html`<div class="app-notice-actions">${actions}</div>` : nothing}
  </div>`;
}

export function offlineNote(updatedAt?: number) {
  const date = updatedAt === undefined ? undefined : new Intl.DateTimeFormat(LOCALES[lang.get()], {
    dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Brussels",
  }).format(updatedAt);
  return appNotice(date ? t("offlineUpdated", { date }) : t("offline"));
}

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
  return html`${data.stale || !navigator.onLine ? offlineNote(data.updatedAt) : nothing}${ready(data.data)}`;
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

function moveTabFocus(event: KeyboardEvent) {
  const list = event.currentTarget as HTMLElement;
  const tabs = [...list.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const index = tabs.findIndex((tab) => tab === event.target);
  if (index < 0) return;
  const next = {
    ArrowLeft: tabs[(index - 1 + tabs.length) % tabs.length],
    ArrowRight: tabs[(index + 1) % tabs.length],
    Home: tabs[0],
    End: tabs[tabs.length - 1],
  }[event.key];
  if (!next) return;
  event.preventDefault();
  tabs[index].tabIndex = -1;
  next.tabIndex = 0;
  next.focus();
}

function resetTabFocus(event: FocusEvent) {
  const list = event.currentTarget as HTMLElement;
  if (list.contains(event.relatedTarget as Node | null)) return;
  for (const tab of list.querySelectorAll<HTMLButtonElement>('[role="tab"]')) {
    tab.tabIndex = tab.getAttribute("aria-selected") === "true" ? 0 : -1;
  }
}

export function segmented<T extends string>(id: string, label: string, value: T, options: Option<T>[], onChange: (v: T) => void, content: unknown) {
  const tabId = (v: T) => `${id}-tab-${v}`;
  const panelId = (v: T) => `${id}-panel-${v}`;
  return html`<div class="segmented" role="tablist" aria-label=${label} @keydown=${moveTabFocus} @focusout=${resetTabFocus}>
    ${options.map(
      (o) => html`<button type="button" role="tab" id=${tabId(o.value)} aria-controls=${panelId(o.value)}
        aria-selected=${o.value === value ? "true" : "false"} tabindex=${o.value === value ? 0 : -1}
        class=${o.value === value ? "is-active" : ""} @click=${() => onChange(o.value)}>
        ${o.label}${o.count !== undefined ? html`<span class="count">${o.count}</span>` : nothing}
      </button>`,
    )}
  </div>
  ${options.map((o) => html`<section class="tab-panel" role="tabpanel" id=${panelId(o.value)}
    aria-labelledby=${tabId(o.value)} tabindex="0" ?hidden=${o.value !== value}>
    ${o.value === value ? content : nothing}
  </section>`)}`;
}

export function chips<T>(label: string, value: T | null, options: Option<T | null>[], onChange: (v: T | null) => void) {
  return html`<div class="chips" role="group" aria-label=${label}>
    ${options.map((o) => filterChip(o.label, o.value === value, () => onChange(o.value)))}
  </div>`;
}

export function iconSwitcher<T>(
  label: string,
  value: T,
  options: { value: T; label: string; icon: TemplateResult }[],
  onChange: (value: T) => void,
) {
  return html`<div class="icon-switcher" role="group" aria-label=${label}>
    ${options.map((option) => html`<button type="button" aria-label=${option.label} title=${option.label}
      aria-pressed=${option.value === value} @click=${() => {
        if (option.value !== value) onChange(option.value);
      }}><span>${option.icon}</span></button>`)}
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
export const filterCount = (count: number | null, hidden = false) =>
  html`<p class=${hidden || count === null ? "visually-hidden" : "filter-count muted small"} role="status">${count === null ? nothing : t(count === 1 ? "oneFilterResult" : "filterResults", { n: String(count) })}</p>`;

export const showMoreButton = (onMore: () => void) =>
  html`<button type="button" class="button button-wide" @click=${(event: MouseEvent) => {
    const list = (event.currentTarget as HTMLElement).parentElement;
    const firstNew = list?.querySelectorAll(".game-link").length ?? 0;
    onMore();
    requestAnimationFrame(() => list?.querySelectorAll<HTMLAnchorElement>(".game-link")[firstNew]?.focus());
  }}>${t("showMore")}</button>`;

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

export function matchLink(game: Game, label = `${game.home.team} – ${game.away.team} · ${dayHeading(game.date, lang.get(), { today: t("today"), tomorrow: t("tomorrow") })}`) {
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

function teamLine(side: Side, other: Side, played: boolean, ours: boolean, showOutcomes: boolean, form?: Standing["form"]) {
  const won = played && side.score !== null && other.score !== null && side.score > other.score;
  return html`<div class=${"team-line" + (won ? " is-winner" : "") + (ours ? " is-ours" : "") + (form?.length ? " has-form" : "")}>
    ${logo(side.clubId, side.logo, side.club || side.team, 22)}
    <span class="team-name"
      ><a href=${appPath(`/team/${side.teamId}`)} class="team-link">${side.team}</a>${side.forfeit
        ? html`<span class="tag tag-quiet">${t("forfeit")}</span>`
        : nothing}</span
    >
    ${showOutcomes && played && !side.forfeit && !other.forfeit ? scoreOutcome(side.score, other.score) : nothing}
    ${played ? html`<span class="score">${side.score ?? "–"}</span>` : nothing}
    ${fixtureForm(form)}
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

export function previousScore(prev: Game | null, firstTeamId: number) {
  if (!prev) return nothing;
  const { home, away } = prev;
  if (home.score === null || away.score === null) return nothing;
  const [winner, loser] = home.score >= away.score ? [home, away] : [away, home];
  const outcome = home.score === away.score ? t("draw") : t("previousWinner", { team: winner.team });
  const first = home.teamId === firstTeamId ? home : away;
  const second = first === home ? away : home;
  const label = `${t("previous")} ${shortDate(prev.date, lang.get())} · ${outcome} ${winner.score}–${loser.score}`;
  return html`<span class="game-prev" data-testid="previous-meeting" role="img" aria-label=${label} title=${label}>
    <span>${t("previousShort")}</span><strong>${first.score}–${second.score}</strong>
  </span>`;
}

export function gameCard(
  game: Game,
  opts: { focus?: Focus; showSeries?: boolean; timeColumn?: boolean; showOutcomes?: boolean; prev?: Game | null;
    formByTeam?: FormByTeam; opponentsOnly?: boolean } = {},
) {
  const { focus = {}, showSeries = true, timeColumn = true, showOutcomes = false, prev = null, formByTeam, opponentsOnly = false } = opts;
  const played = game.status === "played";
  const flagged = isFlagged(game);
  const showLead = timeColumn && !(played && showOutcomes);
  const lead = flagged
    ? gameStatusTag(game)
    : played
      ? resultBadge(game, focus)
      : (game.time ?? "–");
  const line = (side: Side, other: Side) => {
    const ours = isFocus(side, focus);
    const form = played || (opponentsOnly && ours) ? undefined : formByTeam?.[side.teamId];
    return teamLine(side, other, played, ours, showOutcomes, form);
  };
  return html`<article class=${"game" + (flagged ? " is-flagged" : "") + (showLead ? "" : " no-lead") + (showOutcomes ? " game-outcomes" : "")} data-testid="game">
    ${matchLink(game)}
    ${showLead ? html`<div class="game-time">${lead}${played ? nothing : previousScore(prev, game.home.teamId)}</div>` : nothing}
    <div class="game-teams">
      ${line(game.home, game.away)}
      ${line(game.away, game.home)}
      ${showSeries ? html`<div class="game-meta"><a class="game-series" href=${appPath(`/series/${game.seriesId}`)}>${game.seriesShort}</a></div>` : nothing}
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
  standings?: Standing[];
  seriesForms?: ReadonlyMap<number, FormByTeam>;
  limit: number;
  onMore: () => void;
}) {
  const { games, focus, order, empty, showSeries = true, timeColumn = true, showOutcomes = false, pool = games, standings, seriesForms, limit, onMore } = opts;
  if (!games.length) return emptyState(empty);
  const today = belgianToday();
  const sorted = order === "asc" ? games : [...games].reverse();
  const formByTeam = standings && Object.fromEntries(standings.map((row) => [row.teamId, row.form]));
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
          ${list.map((g) => gameCard(g, { focus, showSeries, timeColumn, showOutcomes,
            formByTeam: seriesForms?.get(g.seriesId) ?? formByTeam, opponentsOnly: !!seriesForms,
            prev: g.status === "played" || !timeColumn ? null : previousMeeting(g, pool) }))}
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

export function formBadges(form: Standing["form"]) {
  const outcomes = { W: "won", L: "lost", D: "draw" } as const;
  const initials = { W: "resultWin", L: "resultLoss", D: "resultDraw" } as const;
  const recent = form.slice(-5);
  return html`<span class="form" role="img" aria-label=${`${t("formRecent")} · ${recent.map((result) => t(outcomes[result])).join(", ")}`}>
    ${recent.map((result) => html`<span class="form-mark form-${result}" aria-hidden="true">${t(initials[result])}</span>`)}
  </span>`;
}

export function fixtureForm(form?: Standing["form"]) {
  if (!form?.length) return nothing;
  return html`<span class="game-form">
    <span class="game-form-wide">${formBadges(form)}</span>
    <span class="game-form-narrow">${formBadges(form.slice(-3))}</span>
  </span>`;
}

export function standingsTable(rows: Standing[], focus: Focus = {}) {
  if (!rows.length) return emptyState(t("noRanking"));
  const ours = (r: Standing) => (focus.teamId ? r.teamId === focus.teamId : r.clubId !== null && !!focus.clubIds?.includes(r.clubId));
  return html`<p class="standings-hint muted small">${t("standingsScroll")}</p>
    <div class="table-wrap standings-scroll" role="region" aria-label=${t("standings")} tabindex="0">
    <table class="standings">
      <caption class="visually-hidden">${t("standings")}</caption>
      <thead>
        <tr>
          <th class="c-pos" scope="col" aria-label=${t("position")}>${t("pos")}</th>
          <th class="c-team" scope="col">${t("team")}</th>
          <th class="c-num" scope="col" aria-label=${t("playedLabel")}>${t("playedShort")}</th>
          <th class="c-num" scope="col" aria-label=${t("winsLabel")}>${t("winsShort")}</th>
          <th class="c-num" scope="col" aria-label=${t("lossesLabel")}>${t("lossesShort")}</th>
          <th class="c-num c-pts" scope="col" aria-label=${t("pointsLabel")}>${t("pointsShort")}</th>
          <th class="c-num c-diff" scope="col" aria-label=${t("differenceLabel")}>${t("diffShort")}</th>
          <th class="c-form" scope="col">${t("form")}</th>
        </tr>
      </thead>
      <tbody>
        ${rows.map((r) => {
          const diff = r.pointsFor - r.pointsAgainst;
          return html`<tr class=${ours(r) ? "is-ours" : ""}>
            <td class="c-pos">${r.position}</td>
            <th class="c-team" scope="row">
              <span class="team-cell">
                ${logo(r.clubId, r.logo, r.team, 22)}
                <a href=${appPath(`/team/${r.teamId}`)} class="team-link">${r.team}</a>
              </span>
            </th>
            <td class="c-num">${r.played}</td>
            <td class="c-num">${r.wins}</td>
            <td class="c-num">${r.losses}</td>
            <td class="c-num c-pts">${r.points}</td>
            <td class="c-num c-diff">${diff > 0 ? `+${diff}` : diff}</td>
            <td class="c-form">${r.form.length ? formBadges(r.form) : "–"}</td>
          </tr>`;
        })}
      </tbody>
    </table>
  </div>`;
}
