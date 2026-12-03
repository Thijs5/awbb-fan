// A club's teams and competitions this season: the Teams tab, search results and game filters.

import { html } from "lit";
import type { ClubDetail, Game, Id } from "../shared/types";
import { teamDisplayName } from "./favourite-names";
import { teamLabel } from "./format";
import { setParams } from "./router";
import { t } from "./store";
import { icons, linkedRow, normalize, searchField } from "./templates";

/** Team rows name at most this many competitions; the rest is a count. */
const SHOWN_COMPETITIONS = 2;

export interface ClubTeam {
  id: Id;
  label: string;
  full: string;
  savedLabel: string;
  series: Map<Id, { name: string; games: number }>;
}

/** The club's teams, from its games, with the series each plays in. */
export function clubTeams({ club, games, seasonId }: ClubDetail): ClubTeam[] {
  const map = new Map<Id, ClubTeam>();
  for (const g of games) {
    for (const s of [g.home, g.away]) {
      if (s.clubId !== club.id) continue;
      let entry = map.get(s.teamId);
      if (!entry) {
        const savedLabel = s.teamFull || s.team;
        entry = {
          id: s.teamId,
          label: teamDisplayName(s.teamId, teamLabel(savedLabel, club.name), club.id, club.name, seasonId, club.awbbId),
          full: teamDisplayName(s.teamId, s.team, club.id, s.club || club.name, seasonId, club.awbbId),
          savedLabel,
          series: new Map(),
        };
        map.set(s.teamId, entry);
      }
      const inSeries = entry.series.get(g.seriesId) ?? { name: g.series, games: 0 };
      inSeries.games++;
      entry.series.set(g.seriesId, inSeries);
    }
  }
  return [...map.values()].sort((a, b) => a.label.localeCompare(b.label, "fr", { numeric: true }));
}

/** One row per team, linking to its page; league first, friendlies last. */
export function teamRows(teams: ClubTeam[]) {
  return teams.map(
    (x) => html`<li>
      ${linkedRow({
        href: `/team/${x.id}`,
        title: x.label === x.full ? x.label : html`${x.label} <span class="row-title-quiet">· ${x.full}</span>`,
        subtitle: competitionSummary([...x.series.values()]),
        leading: html`<span class="row-icon">${icons.jersey()}</span>`,
        compact: true,
        testId: "team-row",
      })}
    </li>`,
  );
}

/** "League" or "League · Cup", or the main competition and a count: "League · +7". */
function competitionSummary(series: { name: string; games: number }[]) {
  const names = [...new Set([...series].sort((a, b) => b.games - a.games).map((s) => s.name))];
  return names.length <= SHOWN_COMPETITIONS
    ? names.join(" · ")
    : `${names[0]} · ${t("moreCompetitions", { n: String(names.length - 1) })}`;
}

export interface Competition {
  id: Id;
  name: string;
  games: number;
}

/** The competitions in these games, most games first (league before cup and friendlies). */
export function competitionsOf(games: Game[]): Competition[] {
  const map = new Map<Id, Competition>();
  for (const g of games) {
    const entry = map.get(g.seriesId) ?? { id: g.seriesId, name: g.series, games: 0 };
    entry.games++;
    map.set(g.seriesId, entry);
  }
  return [...map.values()].sort((a, b) => b.games - a.games || a.name.localeCompare(b.name, "fr", { numeric: true }));
}

/** Valid competition IDs from a shared link, in display order. */
export function chosenCompetitions(competitions: Competition[], param: string | null): Id[] {
  const wanted = new Set(param?.split(","));
  return competitions.filter((c) => wanted.has(String(c.id))).map((c) => c.id);
}

function searchCompetitions(form: HTMLFormElement, query: string) {
  const search = normalize(query.trim());
  let found = false;
  for (const option of form.querySelectorAll<HTMLElement>(".competition-option")) {
    option.hidden = !option.dataset.searchName!.includes(search);
    found ||= !option.hidden;
  }
  form.querySelector<HTMLElement>(".competition-no-results")!.hidden = found;
  form.querySelector(".competition-options")!.scrollTop = 0;
}

/** Shared filter for the club and team game lists. The form holds the draft until Apply. */
export function competitionFilter(competitions: Competition[], chosen: Id[]) {
  const first = competitions.find((c) => c.id === chosen[0]);
  const label = chosen.length > 1
    ? t("selectedCompetitions", { n: String(chosen.length) })
    : first?.name ?? t("allCompetitions");
  const actionLabel = (count: number) => count === 0 || count === competitions.length
    ? t("seeAll")
    : t("applyCompetitionSelection", { n: String(count) });
  const updateActionLabel = (form: HTMLFormElement, count: number) => {
    form.querySelector('button[type="submit"]')!.textContent = actionLabel(count);
  };
  return html`<button type="button" class=${chosen.length ? "chip competition-chip is-active" : "chip competition-chip"}
    data-testid="competition-filter" aria-haspopup="dialog" aria-controls="competition-dialog"
    @click=${(event: Event) => {
      const button = event.currentTarget as HTMLButtonElement;
      const dialog = button.nextElementSibling as HTMLDialogElement;
      // Safari can leave focus on the prior element after tapping a button.
      button.focus({ preventScroll: true });
      dialog.showModal();
      const form = dialog.querySelector("form")!;
      form.style.removeProperty("--competition-form-height");
      form.reset();
      // Keep the search and actions in place as the number of visible rows changes.
      form.style.setProperty("--competition-form-height", `${form.getBoundingClientRect().height}px`);
      const selected = new Set(chosen.map(String));
      for (const input of form.querySelectorAll<HTMLInputElement>('input[name="series"]')) {
        input.checked = selected.has(input.value);
      }
      updateActionLabel(form, chosen.length);
    }}><span>${label}</span>${icons.chevron()}</button>
    <dialog id="competition-dialog" class="modal competition-dialog" aria-labelledby="competition-title" aria-describedby="competition-help">
      <form method="dialog" @change=${(event: Event) => {
        const input = event.target as HTMLInputElement;
        if (input.name !== "series") return;
        const form = event.currentTarget as HTMLFormElement;
        updateActionLabel(form, new FormData(form).getAll("series").length);
      }} @reset=${(event: Event) => {
        const form = event.currentTarget as HTMLFormElement;
        searchCompetitions(form, "");
        updateActionLabel(form, 0);
      }} @submit=${(event: SubmitEvent) => {
        event.preventDefault();
        const form = event.currentTarget as HTMLFormElement;
        const values = new FormData(form).getAll("series");
        form.closest("dialog")?.close();
        setParams({ series: values.length === competitions.length ? null : values.join(",") || null, limit: null });
      }}>
        <header class="competition-dialog-head">
          <div class="competition-dialog-title">
            <div>
              <h2 id="competition-title">${t("competitions")}</h2>
              <p id="competition-help" class="muted small">${t("competitionSelectionHint")}</p>
            </div>
            <button type="button" class="button button-quiet competition-close" aria-label=${t("close")} autofocus
              @click=${(event: Event) => (event.currentTarget as HTMLButtonElement).closest("dialog")?.close()}>${icons.close()}</button>
          </div>
          <div @keydown=${(event: KeyboardEvent) => {
            if (event.key === "Enter" && !event.isComposing) event.preventDefault();
          }}>
            ${searchField(undefined, t("searchCompetition"), (value, input) => searchCompetitions(input.form!, value))}
          </div>
        </header>
        <div class="competition-options">
          ${competitions.map((c) => html`<label class="competition-option" data-search-name=${normalize(c.name)}>
            <input type="checkbox" name="series" value=${c.id} />
            <span>${c.name}</span>
          </label>`)}
          <p class="muted competition-no-results" role="status" hidden>${t("noCompetitionFound")}</p>
        </div>
        <div class="competition-dialog-actions">
          <button type="reset" class="button button-quiet">${t("resetCompetitionSelection")}</button>
          <button type="submit" class="button button-primary" .textContent=${actionLabel(chosen.length)}></button>
        </div>
      </form>
    </dialog>`;
}
