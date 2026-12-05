import { appPath } from "./paths";
// Stateless UI pieces as lit-html template functions.

import { html, noChange, nothing, svg, type TemplateResult } from "lit";
import { ifDefined } from "lit/directives/if-defined.js";
import { live } from "lit/directives/live.js";
import type { Club, FormByTeam, Game, Id, Side, Standing } from "../shared/types";
import type { Loadable } from "./data";
import { parseColours } from "../shared/colors";
import { isFlagged, isWinningSide } from "../shared/games";
import { addDays, belgianToday, compactDate, dayHeading, isWeekStart, scoringMargin, weekRange } from "./format";
import { clubDisplayName, clubName, matchName, sideName, teamDisplayName } from "./favourite-names";
import { LOCALES, type Key } from "./i18n";
import { kitColourLabel } from "./kit-colours";
import { getParam, setParam } from "./router";
import { seriesAchievements, seriesScoring } from "./series-stats";
import { lang, MAX_ALIAS_LENGTH, t, type FavouriteSettings } from "./store";

// ---------- logo ----------

/** Club logo: prebuilt static WebP → server /img fallback → initials. */
export function logo(clubId: Id | null, src: string | null, name: string, size = 28) {
  return html`<club-logo .clubId=${clubId} .src=${src} .name=${name} .size=${size}></club-logo>`;
}

// ---------- icons ----------

const svgIcon = (body: TemplateResult, size = 22) =>
  html`<svg viewBox="0 0 24 24" width=${size} height=${size} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

/** A club crest (shield): the Clubs icon and the frame of clubs without a logo. */
export const CREST = "M12 3 4.5 6v5.5c0 4.4 3.1 8.1 7.5 9.5 4.4-1.4 7.5-5.1 7.5-9.5V6z";
const STAR = "M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z";

export const icons = {
  star: (filled = false) =>
    html`<svg class="star" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d=${STAR} fill=${filled ? "currentColor" : "none"} stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" /></svg>`,
  home: () => svgIcon(svg`<path d=${STAR} />`),
  clubs: () => svgIcon(svg`<path d=${CREST} />`),
  jersey: () => svgIcon(svg`<path d="M8.5 3.5c.4 1.9 1.8 3 3.5 3s3.1-1.1 3.5-3l3 1.2v3.6c-1.3.7-2 2-2 3.4v8.8h-9v-8.8c0-1.4-.7-2.7-2-3.4V4.7z" />`, 20),
  trophy: () =>
    svgIcon(svg`<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.5a3 3 0 0 0 3.5 4M16 6h3.5a3 3 0 0 1-3.5 4M12 13v4M8.5 20.5h7M10 17h4l.5 3.5h-5z" />`),
  target: () => svgIcon(svg`<circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" />`),
  flame: () => svgIcon(svg`<path d="M12 22c-4 0-7-2.8-7-6.5 0-2.6 1.4-4.7 3.5-6.4 0 1.6.7 2.5 1.6 2.9C11.7 9.5 12.6 6.7 12 3c4.2 3 7 7.3 7 12.5 0 3.7-3 6.5-7 6.5Z" />`),
  chevron: () =>
    html`<svg class="chevron" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m9 6 6 6-6 6" /></svg>`,
  search: () => svgIcon(svg`<circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" />`, 18),
  plus: () => svgIcon(svg`<path d="M12 5v14M5 12h14" />`, 18),
  minus: () => svgIcon(svg`<path d="M5 12h14" />`, 18),
  close: () => svgIcon(svg`<path d="m6 6 12 12M18 6 6 18" />`, 18),
  settings: () => svgIcon(svg`<path d="M10 3h4l.7 2.8 2 .9 2.5-1.3 2 3.5-2.1 2v2.2l2.1 2-2 3.5-2.5-1.3-2 .9-.7 2.8h-4l-.7-2.8-2-.9-2.5 1.3-2-3.5 2.1-2v-2.2l-2.1-2 2-3.5 2.5 1.3 2-.9z" /><circle cx="12" cy="12" r="3" />`, 20),
  sun: () => svgIcon(svg`<circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />`, 18),
  moon: () => svgIcon(svg`<path d="M20.5 15.3A9 9 0 0 1 8.7 3.5a9 9 0 1 0 11.8 11.8z" />`, 18),
  contrast: () => svgIcon(svg`<circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none" />`, 18),
  check: () => svgIcon(svg`<path d="m5 12 4 4L19 6" />`, 16),
  copy: () => svgIcon(svg`<rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />`, 16),
  list: () => svgIcon(svg`<path d="M8 6h12M8 12h12M8 18h12M4 6h.1M4 12h.1M4 18h.1" />`, 20),
  stats: () => svgIcon(svg`<path d="M4 20h16M7 16v-5m5 5V5m5 11V8" />`, 20),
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

export function addFavouritesLink(first = false) {
  return html`<a class=${first ? "button button-primary" : "button button-compact"} href=${appPath("/clubs?add=favourites")}
    >${icons.plus()} ${t(first ? "addFirstFavourite" : "addFavourites")}</a>`;
}

export function clubHeading(club: { id: Id | null; logo: string | null; name: string }, title: TemplateResult, details: TemplateResult, action?: TemplateResult) {
  return html`<header class="club-head">
    ${logo(club.id, club.logo, club.name, 64)}
    <div class="club-head-text">${title}${details}</div>
    ${action ?? nothing}
  </header>`;
}

export function linkedRow({
  href, title, subtitle, status, leading, trailing = icons.chevron(), compact = false, testId,
}: {
  href: string;
  title: string | TemplateResult;
  subtitle?: string;
  status?: string;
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
      ${status !== undefined ? html`<span class="row-sub">${status}</span>` : nothing}
    </span>
    ${trailing}
  </a>`;
}

/** A row with separate buttons beside its main content. */
export function rowWithAction(row: TemplateResult, ...actions: TemplateResult[]) {
  return html`<div class="row-with-action">${row}${actions}</div>`;
}

export function clubRowSubtitle({ city, league }: Club) {
  return [city, city === league ? "" : league].filter(Boolean).join(" · ") || undefined;
}

export function clubRowLink(club: Club, testId: string, trailing?: TemplateResult | typeof nothing, status?: string) {
  const name = clubName(club);
  return linkedRow({
    href: `/club/${club.id}`,
    title: name,
    subtitle: clubRowSubtitle(club),
    status,
    leading: logo(club.id, club.logo, name, 36),
    trailing,
    testId,
  });
}

/**
 * Star toggle. `chip` renders it inside a team chip; `name` names the club or team
 * for screen readers where several toggles share a screen.
 */
export function favouriteToggle(active: boolean, toggle: () => void, kind: "club" | "team" = "club", { chip, name }: { chip?: string; name?: string } = {}) {
  const named = chip ?? name;
  const label = named === undefined
    ? t(kind === "team" ? "favouriteTeam" : "favouriteClub")
    : kind === "team" ? t("favouriteNamedTeam", { team: named }) : t("favouriteNamedClub", { club: named });
  return html`<button type="button" class=${chip === undefined ? "button favourite-toggle" : "chip-favourite"} aria-pressed=${active}
    aria-label=${label}
    title=${t(active ? "removeFavourite" : kind === "team" ? "saveTeam" : "setFavourite")}
    @click=${toggle} data-testid=${chip === undefined ? "favourite-toggle" : "team-filter-favourite"}>${icons.star(active)}</button>`;
}

export function favouriteSettingsControl(
  id: string, official: string, name: string, settings: Readonly<FavouriteSettings>,
  save: (settings: FavouriteSettings) => void,
) {
  return html`<button type="button" class="button button-quiet favourite-settings-trigger"
      aria-haspopup="dialog" aria-controls=${id} aria-label=${t("editNamedFavourite", { name })} title=${t("favouriteSettings")}
      @click=${(event: Event) => {
        const button = event.currentTarget as HTMLButtonElement;
        const dialog = button.nextElementSibling as HTMLDialogElement;
        dialog.querySelector("form")!.reset();
        button.focus({ preventScroll: true });
        dialog.showModal();
      }}>${icons.settings()}</button>
    <dialog class="modal favourite-editor" id=${id} aria-labelledby=${id + "-title"} aria-describedby=${id + "-name"}>
      <form method="dialog" @submit=${(event: SubmitEvent) => {
        event.preventDefault();
        const form = event.currentTarget as HTMLFormElement;
        const data = new FormData(form);
        form.closest("dialog")!.close();
        save({ alias: String(data.get("alias") ?? "").trim(), includeGames: data.has("includeGames") });
      }}>
        <header>
          <h2 id=${id + "-title"}>${t("favouriteSettings")}</h2>
          <p class="muted" id=${id + "-name"}>${official}</p>
        </header>
        <div class="favourite-editor-fields">
          <div>
            <label class="favourite-alias">${t("favouriteAlias")}
              <input name="alias" maxlength=${MAX_ALIAS_LENGTH} autocomplete="off" value=${settings.alias}
                aria-describedby=${id + "-alias-hint"}>
            </label>
            <p class="muted small" id=${id + "-alias-hint"}>${t("favouriteAliasHint")}</p>
          </div>
          <label class="favourite-games-option">
            <span>${t("includeFavouriteGames")} <small class="muted" id=${id + "-games-hint"}>${t("includeFavouriteGamesHint")}</small></span>
            <input type="checkbox" role="switch" name="includeGames" ?checked=${settings.includeGames}
              aria-label=${t("includeFavouriteGames")} aria-describedby=${id + "-games-hint"}>
          </label>
        </div>
        <footer>
          <button type="button" class="button" autofocus
            @click=${(event: Event) => (event.currentTarget as HTMLButtonElement).closest("dialog")!.close()}>${t("cancel")}</button>
          <button class="button button-primary" type="submit">${t("save")}</button>
        </footer>
      </form>
    </dialog>`;
}

// ---------- loading / error ----------

export function appNotice(text: string, actions?: TemplateResult, detail?: string) {
  return html`<div class="app-notice">
    <div role="status">${detail ? html`<strong>${text}</strong><p>${detail}</p>` : text}</div>
    ${actions ? html`<div class="app-notice-actions">${actions}</div>` : nothing}
  </div>`;
}

export function savedDataNotice(connected: boolean, updatedAt?: number) {
  const date = updatedAt === undefined ? undefined : new Intl.DateTimeFormat(LOCALES[lang.get()], {
    dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Brussels",
  }).format(updatedAt);
  return appNotice(
    t(connected ? "refreshFailed" : "noConnection"),
    undefined,
    date ? t("savedDataAsOf", { date }) : t("savedData"),
  );
}

export function loadingProgress(label: string, progress?: { done: number; total: number }) {
  return html`<div class="loading-progress" role="status">
    <div class="loading-progress-label">
      <span>${label}</span>
      ${progress ? html`<span>${progress.done} / ${progress.total}</span>` : nothing}
    </div>
    <progress class="visually-hidden" aria-label=${label} max=${progress?.total ?? 1} value=${progress?.done ?? nothing}></progress>
    <div class="loading-track" ?data-indeterminate=${!progress} aria-hidden="true">
      <div class="loading-fill" style=${progress ? `width:${100 * progress.done / progress.total}%` : nothing}></div>
    </div>
  </div>`;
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
  return html`${data.stale || !navigator.onLine ? savedDataNotice(navigator.onLine, data.updatedAt) : nothing}${ready(data.data)}`;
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

export function viewSwitcher<T>(
  label: string,
  value: T,
  options: { value: T; label: string; icon?: TemplateResult }[],
  onChange: (value: T) => void,
) {
  return html`<div class="view-switcher" role="group" aria-label=${label}>
    ${options.map((option) => html`<button type="button" class=${option.icon ? nothing : "has-label"}
      aria-label=${ifDefined(option.icon ? option.label : undefined)} title=${ifDefined(option.icon ? option.label : undefined)}
      aria-pressed=${option.value === value} @click=${() => {
        if (option.value !== value) onChange(option.value);
      }}><span>${option.icon ?? option.label}</span></button>`)}
  </div>`;
}

export function weekNavigation(start: string, current: string, onChange: (start: string) => void) {
  const previous = addDays(start, -7);
  const next = addDays(start, 7);
  return html`<div class="week-navigation" role="group" aria-label=${t("gameWeek")}>
    <button class="button week-previous" type="button" aria-label=${t("previousWeek")} title=${t("previousWeek")}
      ?disabled=${!isWeekStart(previous)} @click=${() => onChange(previous)}>${icons.chevron()}</button>
    <div class="week-selection" role="status"><span class="week-range" tabindex="-1">${weekRange(start, lang.get())}</span></div>
    <button class="button week-next" type="button" aria-label=${t("nextWeek")} title=${t("nextWeek")}
      ?disabled=${!isWeekStart(next)} @click=${() => onChange(next)}>${icons.chevron()}</button>
    <div class="week-current">${start === current ? t("thisWeek")
      : html`<button class="link-button" type="button" @click=${(event: Event) => {
          const button = event.currentTarget as HTMLButtonElement;
          button.closest(".week-navigation")?.querySelector<HTMLElement>(".week-range")?.focus({ preventScroll: true });
          onChange(current);
        }}>${t("showCurrentWeek")}</button>`}</div>
  </div>`;
}

/** Toggle chips: any number can be on; the "all" chip clears the selection. */
export function multiChips<T>(label: string, allLabel: string, selected: T[], options: (Option<T> & { action?: TemplateResult })[], onChange: (v: T[]) => void) {
  const toggle = (v: T) => onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  return html`<div class="chips" role="group" aria-label=${label}>
    ${filterChip(allLabel, selected.length === 0, () => onChange([]))}
    ${options.map((o) => {
      const filter = filterChip(o.label, selected.includes(o.value), () => toggle(o.value));
      return o.action ? html`<span class="chip-with-action">${filter}${o.action}</span>` : filter;
    })}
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

export function searchField(value: string | undefined, placeholder: string, onInput: (value: string, input: HTMLInputElement) => void) {
  return html`<label class="search">
    ${icons.search()}
    <input
      type="search"
      .value=${value === undefined ? noChange : live(value)}
      @input=${(e: Event) => {
        const input = e.currentTarget as HTMLInputElement;
        onInput(input.value, input);
      }}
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

/** Highlight saved clubs and teams, or focus on a single team. */
export interface Focus {
  clubIds?: Id[];
  teamIds?: Id[];
  teamId?: Id | null;
}

const isFocus = (side: Side, f: Focus) =>
  f.teamId ? side.teamId === f.teamId
    : !!f.teamIds?.includes(side.teamId) || (side.clubId !== null && !!f.clubIds?.includes(side.clubId));

export function matchLink(game: Game, label = `${matchName(game)} · ${dayHeading(game.date, lang.get(), { today: t("today"), tomorrow: t("tomorrow") })}`) {
  return html`<a class="game-link" href=${appPath(`/match/${game.seriesId}/${game.id}`)} aria-label=${label}>${icons.chevron()}</a>`;
}

export function shareMatchButton(matchUrl: string, directions: string | null) {
  const message = directions ? `${matchUrl}\n\n${t("directions")}\n${directions}` : matchUrl;
  return html`<copy-button .value=${message} .shareLabel=${t("shareMatch")} .label=${t("copyShareMessage")}
    .copiedLabel=${t("shareMessageCopied")} .testId=${"share-match"}></copy-button>`;
}

export function gameStatusTag(game: Game) {
  return isFlagged(game)
    ? html`<span class="tag tag-warn">${t(game.status as "postponed" | "stopped" | "cancelled")}</span>`
    : nothing;
}

export function fixtureWhen(game: Game, today = belgianToday()) {
  const language = lang.get();
  const date = dayHeading(game.date, language, { today: t("today"), tomorrow: t("tomorrow") }, today);
  const time = game.time && !isFlagged(game) ? game.time.padStart(5, "0") : null;
  return html`<div class="team-fixture-when">
    <time class="team-game-date" datetime=${game.date} aria-label=${date} title=${date}>${compactDate(game.date, language)}</time>
    ${time ? html`<time class="team-fixture-time" datetime=${game.date + "T" + time}>${time}</time>` : nothing}
  </div>`;
}

export function scoreOutcome(score: number | null, opposingScore: number | null) {
  if (score === null || opposingScore === null) return nothing;
  const outcome = score === opposingScore ? "draw" : score > opposingScore ? "won" : "lost";
  return html`<span class="score-outcome outcome-${outcome}">${t(outcome)}</span>`;
}

function teamLine(side: Side, other: Side, played: boolean, ours: boolean, form?: Standing["form"]) {
  const won = played && isWinningSide(side, other);
  const name = sideName(side);
  return html`<div class=${"team-line" + (won ? " is-winner" : "") + (ours ? " is-ours" : "")}>
    ${logo(side.clubId, side.logo, clubDisplayName(side.clubId, side.club || name), 22)}
    <span class="team-name"
      ><a href=${appPath(`/team/${side.teamId}`)} class="team-link">${name}</a>${side.forfeit
        ? html`<span class="tag tag-quiet">${t("forfeit")}</span>`
        : nothing}</span
    >
    ${played ? html`<span class="score">${side.score ?? "–"}</span>` : nothing}
    ${fixtureForm(form, name)}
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

export function gameCard(
  game: Game,
  opts: { focus?: Focus; showSeries?: boolean; timeColumn?: boolean; dateInCard?: boolean;
    showFinal?: boolean; formByTeam?: FormByTeam } = {},
) {
  const { focus = {}, showSeries = true, timeColumn = true, dateInCard = false, showFinal = false, formByTeam } = opts;
  const played = game.status === "played";
  const flagged = isFlagged(game);
  const showLead = dateInCard || timeColumn;
  const lead = flagged
    ? gameStatusTag(game)
    : played
      ? (showFinal ? html`<span class="game-final">${t("gameFinal")}</span>` : resultBadge(game, focus))
      : (game.time ?? "–");
  const line = (side: Side, other: Side) => {
    const ours = isFocus(side, focus);
    const form = played ? undefined : formByTeam?.[side.teamId];
    return teamLine(side, other, played, ours, form);
  };
  return html`<article class=${"game" + (flagged ? " is-flagged" : "") + (showLead ? "" : " no-lead")} data-testid="game">
    ${matchLink(game)}
    ${dateInCard ? fixtureWhen(game) : showLead ? html`<div class="game-time">${lead}</div>` : nothing}
    <div class="game-teams">
      ${line(game.home, game.away)}
      ${line(game.away, game.home)}
      ${dateInCard && flagged ? html`<div class="game-meta">${gameStatusTag(game)}</div>` : nothing}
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
  dateInCard?: boolean;
  showFinal?: boolean;
  standings?: Standing[];
  seriesForms?: ReadonlyMap<Id, FormByTeam>;
  limit?: number;
  onMore?: () => void;
}) {
  const { games, focus, order, empty, showSeries = true, timeColumn = true, dateInCard = false, showFinal, standings, seriesForms, limit = games.length, onMore } = opts;
  if (!games.length) return emptyState(empty);
  const today = belgianToday();
  const sorted = order === "asc" ? games : [...games].reverse();
  const visible = sorted.slice(0, limit);
  const formByTeam = standings && Object.fromEntries(standings.map((row) => [row.teamId, row.form]));
  const cards = (list: Game[]) => html`<div class="day-games">${list.map((g) =>
    gameCard(g, { focus, showSeries, timeColumn, dateInCard, showFinal,
      formByTeam: (g.date >= today ? seriesForms?.get(g.seriesId) : undefined) ?? formByTeam }))}</div>`;
  const days: [string, Game[]][] = [];
  for (const g of dateInCard ? [] : visible) {
    const last = days[days.length - 1];
    if (last && last[0] === g.date) last[1].push(g);
    else days.push([g.date, [g]]);
  }
  return html`<div class="game-list">
    ${dateInCard ? cards(visible) : days.map(
      ([date, list]) => html`<section class="day">
        <h3 class="day-heading">${dayHeading(date, lang.get(), { today: t("today"), tomorrow: t("tomorrow") }, today)}</h3>
        ${cards(list)}
      </section>`,
    )}
    ${onMore && sorted.length > limit ? showMoreButton(onMore) : nothing}
  </div>`;
}

// ---------- kit colours ----------

/** "● Bleu" with drawn colour dots (no emoji in the UI). */
export function kit(text: string | null) {
  if (!text) return nothing;
  const colours = parseColours(text);
  const swatches = colours.map((c) => html`<span class="swatch swatch-${c}" aria-hidden="true"></span>`);
  const label = kitColourLabel(text, lang.get(), colours);
  return html`<span class="kit">${swatches}<span>${label}</span></span>`;
}

export function kitSwatches(jersey: string | null, shorts: string | null) {
  const garments = [jersey, shorts].filter((text): text is string => !!text);
  if (!garments.length) return nothing;
  const palette = garments.map((text) => {
    const colours = parseColours(text);
    return { colours, label: kitColourLabel(text, lang.get(), colours) };
  });
  const labels = [...new Set(palette.map(({ label }) => label))].join(" / ");
  const description = `${t("kitColours")} · ${labels}`;
  return html`<span class="kit kit-swatches" role="img" aria-label=${description} title=${description}>
    ${palette.map(({ colours }) => colours.length
      ? html`<span class="kit-orb" aria-hidden="true">${colours.map((colour) => html`<span class="swatch swatch-${colour}"></span>`)}</span>`
      : html`<span aria-hidden="true">–</span>`)}
  </span>`;
}

// ---------- standings ----------

export function formBadges(form: Standing["form"], teamName?: string) {
  const outcomes = { W: "won", L: "lost", D: "draw" } as const;
  const initials = { W: "resultWin", L: "resultLoss", D: "resultDraw" } as const;
  const recent = form.slice(-5);
  const label = [t("formRecent"), teamName, recent.map((result) => t(outcomes[result])).join(", ")].filter(Boolean).join(" · ");
  return html`<span class="form" role="img" aria-label=${label}>
    ${recent.map((result) => html`<span class="form-mark form-${result}" aria-hidden="true">${t(initials[result])}</span>`)}
  </span>`;
}

export function fixtureForm(form?: Standing["form"], teamName?: string) {
  if (!form?.length) return nothing;
  return html`<span class="game-form">${formBadges(form, teamName)}</span>`;
}

function standingFeatured(row: Standing, focus: Focus) {
  return focus.teamId ? row.teamId === focus.teamId : row.clubId !== null && !!focus.clubIds?.includes(row.clubId);
}

function standingTeam(row: Standing, name: string) {
  return html`<span class="team-cell">
    ${logo(row.clubId, row.logo, name, 22)}
    <a href=${appPath(`/team/${row.teamId}`)} class="team-link">${name}</a>
  </span>`;
}

type StandingName = (row: Standing) => string;

function standingsTable(rows: Standing[], focus: Focus, nameOf: StandingName) {
  if (!rows.length) return emptyState(t("noRanking"));
  return html`<div class="table-wrap standings-scroll" role="region" aria-label=${t("standings")} tabindex="0">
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
          return html`<tr class=${standingFeatured(r, focus) ? "is-ours" : ""}>
            <td class="c-pos">${r.position}</td>
            <th class="c-team" scope="row">
              ${standingTeam(r, nameOf(r))}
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
  </div>
  <p class="standings-hint muted small">${t("standingsScroll")}</p>`;
}

export function standingsView(
  rows: Standing[], games: Game[], seriesId: Id, focus: Focus, showStats: boolean, onChange: (show: boolean) => void,
) {
  if (!rows.length) return emptyState(t("noRanking"));
  const sides = new Map<Id, Side>();
  for (const { home, away } of games) {
    for (const side of [home, away]) {
      if (side.club) sides.set(side.teamId, side);
    }
  }
  const nameOf: StandingName = (row) => {
    const side = sides.get(row.teamId);
    return teamDisplayName(row.teamId, row.team, side?.clubId ?? row.clubId, side?.club);
  };
  return html`<div class="standings-view">
    <div class="standings-layout">
      <h2 class="group-title" id=${showStats ? "series-stats-heading" : nothing}>
        ${showStats ? statsHeadingHelp("standingsStats", "standingsStatsScope", "statsGuide") : t("standings")}
      </h2>
      ${viewSwitcher(t("standingsView"), showStats, [
        { value: false, label: t("standings"), icon: icons.list() },
        { value: true, label: t("statistics"), icon: icons.stats() },
      ], onChange)}
    </div>
    ${showStats ? standingsStats(rows, games, seriesId, focus, nameOf) : standingsTable(rows, focus, nameOf)}
  </div>`;
}

const statsColumns = [
  { title: "scoringSample", label: "playedShort", help: "scoringSampleHelp" },
  { title: "avgMargin", label: "marginShort", help: "marginHelp" },
  { title: "avgScoredAllowed", label: "scoredAllowedShort", help: "scoredAllowedHelp" },
  { title: "officialWinRate", label: "winRateShort", help: "winRateHelp" },
  { title: "gapAbove", label: "gapShort", help: "gapHelp" },
] as const satisfies readonly { title: Key; label: Key; help: Key }[];

function statsHeadingHelp(title: Key, ...help: Key[]) {
  return html`<button type="button" class="stats-heading-help" aria-haspopup="dialog" aria-controls="stat-help"
    @click=${(event: Event) => showStatHelp(event, title, ...help)}>
    ${t(title)}
    ${svgIcon(svg`<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>`, 16)}
  </button>`;
}

function showStatHelp(event: Event, title: Key, ...help: Key[]) {
  const button = event.currentTarget as HTMLButtonElement;
  const dialog = button.closest(".standings-view")?.querySelector("dialog");
  if (!dialog) return;
  dialog.querySelector("h3")!.textContent = t(title);
  dialog.querySelector("p")!.textContent = help.map((key) => t(key)).join(" ");
  // Safari leaves focus on the prior element after tapping a button.
  button.focus();
  dialog.showModal();
}

function standingsStats(rows: Standing[], games: Game[], seriesId: Id, focus: Focus, nameOf: StandingName) {
  const scoring = seriesScoring(games, seriesId);
  const number = new Intl.NumberFormat(LOCALES[lang.get()], { maximumFractionDigits: 1 });
  const percent = new Intl.NumberFormat(LOCALES[lang.get()], { style: "percent", maximumFractionDigits: 1 });

  return html`<section class="group series-stats">
    <p class="visually-hidden" id="series-stats-scope">${t("standingsStatsScope")}</p>
    <div class="table-wrap standings-scroll" role="region" aria-labelledby="series-stats-heading" tabindex="0">
      <table class="stats-table" aria-labelledby="series-stats-heading" aria-describedby="series-stats-scope">
        <thead><tr>
          <th class="c-pos" scope="col" aria-label=${t("position")}>${t("pos")}</th>
          <th class="c-team" scope="col">${t("team")}</th>
          ${statsColumns.map(({ title, label, help }) => html`<th scope="col" aria-label=${t(title)}>
            <button type="button" class="stat-help-trigger" aria-label=${t("statHelpTrigger", { stat: t(title) })}
              aria-haspopup="dialog" aria-controls="stat-help" @click=${(event: Event) => showStatHelp(event, title, help)}>${t(label)}</button>
          </th>`)}
        </tr></thead>
        <tbody>
          ${rows.map((row, i) => {
            const stats = scoring.get(row.teamId);
            const above = rows[i - 1];
            return html`<tr class=${standingFeatured(row, focus) ? "is-ours" : ""}>
              <td class="c-pos">${row.position}</td>
              <th class="c-team" scope="row">
                ${standingTeam(row, nameOf(row))}
                ${row.forfeits ? html`<span class="stats-forfeit muted small">${t(row.forfeits === 1 ? "oneForfeit" : "forfeitCount", { n: String(row.forfeits) })}</span>` : nothing}
              </th>
              <td>${stats?.count ?? 0}</td>
              <td class="stats-margin">${stats ? scoringMargin(stats.margin, number) : "–"}</td>
              <td>${stats ? `${number.format(stats.scored)} / ${number.format(stats.allowed)}` : "–"}</td>
              <td>${row.played > 0 ? percent.format(row.wins / row.played) : "–"}</td>
              <td>${above ? number.format(above.points - row.points) : "–"}</td>
            </tr>`;
          })}
        </tbody>
      </table>
    </div>
    <p class="standings-hint muted small">${t("statsScroll")}</p>
    ${achievements(rows, scoring, number, nameOf)}
    <dialog class="modal stat-help" id="stat-help" aria-labelledby="stat-help-title" aria-describedby="stat-help-text">
      <h3 id="stat-help-title"></h3>
      <p id="stat-help-text"></p>
      <form method="dialog"><button class="button" autofocus>${t("close")}</button></form>
    </dialog>
  </section>`;
}

function achievements(rows: Standing[], scoring: ReturnType<typeof seriesScoring>, number: Intl.NumberFormat, nameOf: StandingName) {
  const inverse = getParam("achievements") === "worst";
  const { attack, defense, streak, result } = seriesAchievements(rows, scoring, inverse);
  type TeamScoring = (typeof attack)[number]["stats"];
  const awards = [
    { title: inverse ? "lowestScoring" : "bestAttack", icon: icons.target, teams: attack, value: (stats: TeamScoring) => t("awardPointsPerGame", { n: number.format(stats.scored) }), sample: true },
    { title: inverse ? "mostPointsAllowed" : "bestDefense", icon: icons.clubs, teams: defense, value: (stats: TeamScoring) => t("awardPointsPerGame", { n: number.format(stats.allowed) }), sample: true },
    {
      title: inverse ? "longestLosingStreak" : "longestWinStreak", icon: icons.flame, teams: streak, sample: false,
      value: (stats: TeamScoring) => t(inverse ? "consecutiveLosses" : "consecutiveWins", {
        n: number.format(inverse ? stats.longestLosingStreak : stats.longestStreak),
      }),
    },
    {
      title: inverse ? "biggestLoss" : "biggestWin", icon: icons.trophy, teams: result, sample: false,
      value: (stats: TeamScoring) => (inverse ? stats.biggestLoss : stats.biggestWin)?.score,
    },
  ] as const;
  if (!scoring.size) return nothing;

  return html`<section class="group series-achievements" aria-labelledby="achievement-heading">
    <div class="achievements-header">
      <h3 class="group-title" id="achievement-heading">${statsHeadingHelp("seriesAchievements", "achievementScope")}</h3>
      ${viewSwitcher(t("achievementView"), inverse, [
        { value: false, label: t("achievementHighs") },
        { value: true, label: t("achievementLows") },
      ], (value) => setParam("achievements", value ? "worst" : null))}
    </div>
    ${awards.every(({ teams }) => !teams.length) ? emptyState(t("noAchievements")) : nothing}
    <ul class="achievement-grid">
      ${awards.filter(({ teams }) => teams.length).map(({ title, icon, teams, value, sample }) => html`<li class="achievement">
        <h4>${t(title)}${icon()}</h4>
        <ul>
          ${teams.map(({ team, stats }) => html`<li class="achievement-team">
            ${standingTeam(team, nameOf(team))}
            <p><strong>${value(stats)}</strong>${sample ? html` <span class="muted small">· ${t("nGames", { n: number.format(stats.count) })}</span>` : nothing}</p>
          </li>`)}
        </ul>
      </li>`)}
    </ul>
  </section>`;
}

export function matchupStats(match: Game, games: Game[]) {
  const scoring = seriesScoring(games, match.seriesId, match);
  const number = new Intl.NumberFormat(LOCALES[lang.get()], { maximumFractionDigits: 1 });
  const teams = [match.home, match.away];
  const stats = teams.map((team) => scoring.get(team.teamId));
  if (stats.every((row) => !row)) return nothing;

  const comparisonRow = (label: Key, metric: "margin" | "scored" | "allowed", direction: 1 | -1 = 1) => {
    const values = stats.map((row) => row?.[metric]);
    const formatted = values.map((value) => {
      if (value === undefined) return "–";
      return metric === "margin" ? scoringMargin(value, number) : number.format(value);
    });
    const [home, away] = values;
    let better = -1;
    if (home !== undefined && away !== undefined && formatted[0] !== formatted[1]) {
      better = (home - away) * direction > 0 ? 0 : 1;
    }

    return html`<tr><th scope="row">${t(label)}</th>
      ${formatted.map((value, i) => html`<td>${i === better ? html`<strong>${value}</strong>` : value}</td>`)}
    </tr>`;
  };

  return html`<section class="group" aria-labelledby="match-stats-heading">
    <h2 class="group-title" id="match-stats-heading">${t("matchStats")}</h2>
    <p class="opponent-scope muted small" id="match-stats-scope">${t("matchStatsScope")}</p>
    <div class="table-wrap">
      <table class="opponent-table matchup-stats" aria-labelledby="match-stats-heading" aria-describedby="match-stats-scope">
        <thead><tr>
          <td></td>
          ${teams.map((team) => html`<th scope="col">${sideName(team)}</th>`)}
        </tr></thead>
        <tbody>
          ${comparisonRow("avgMargin", "margin")}
          ${comparisonRow("scoredPerGame", "scored")}
          ${comparisonRow("allowedPerGame", "allowed", -1)}
          <tr><th scope="row">${t("games")}</th>${stats.map((row) => html`<td>${row?.count ?? 0}</td>`)}</tr>
        </tbody>
      </table>
    </div>
  </section>`;
}
