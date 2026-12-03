import { appPath, idAttribute } from "../paths";
import { html } from "lit";
import type { SeriesDetail, Id } from "../../shared/types";
import { Data, api } from "../data";
import { splitGames } from "../format";
import { getParam, setParam, setParams, setTitle, visibleLimit } from "../router";
import { favourites, t } from "../store";
import { type Option, awaitData, gameList, segmented, standingsView } from "../templates";
import "./calendar-feed";
import { AppElement } from "./base";

type View = "standings" | "results" | "upcoming";
const PAGE = 30;

export class SeriesPage extends AppElement {
  static properties = {
    seriesId: { attribute: "series-id", converter: idAttribute },
  };

  seriesId: Id = 0;
  private data = new Data<SeriesDetail>(this);

  render() {
    const d = this.data.use(api.series(this.seriesId));
    setTitle(d.state === "ready" ? d.data.series.name : null);
    return html`<div class="page">${awaitData(d, (detail) => this.view(detail))}</div>`;
  }

  private view({ series, standings, games }: SeriesDetail) {
    const focus = { clubIds: favourites.get() };
    const { results, upcoming } = splitGames(games);

    const options: Option<View>[] = [];
    if (standings.length) options.push({ value: "standings", label: t("standings") });
    options.push({ value: "results", label: t("results"), count: results.length });
    options.push({ value: "upcoming", label: t("upcoming"), count: upcoming.length });
    const view = (options.find((o) => o.value === getParam("view")) ?? options[0]).value;
    const limit = visibleLimit(PAGE);
    const more = () => setParam("limit", String(limit + PAGE));
    const panel = view === "standings"
      ? standingsView(standings, games, series.id, focus, getParam("table") === "stats", (stats) => setParam("table", stats ? "stats" : null))
      : html`
          ${view === "upcoming" && upcoming.length && standings.some((row) => row.form.length) ? html`<p class="form-note muted small">${t("formRecent")}</p>` : ""}
          ${gameList({ games: view === "upcoming" ? upcoming : results, focus, order: view === "upcoming" ? "asc" : "desc",
            empty: t(view === "upcoming" ? "noUpcoming" : "noResults"), showSeries: false, timeColumn: view === "upcoming",
            standings: view === "upcoming" ? standings : undefined, limit, onMore: more })}
        `;

    return html`
      <header class="series-head">
        <p class="eyebrow">
          <a href=${appPath(`/competitions?org=${encodeURIComponent(series.organization)}`)}>${series.organization}</a><span aria-hidden="true"> · </span>${series.competition}
        </p>
        <h1>${series.name}</h1>
      </header>
      ${segmented<View>("series-views", series.name, view, options, (v) => {
        if (v !== view) setParams({ view: v, limit: null });
      }, panel)}
      <calendar-feed .path=${`/ics/series/${series.id}.ics`} .feedName=${series.name} .note=${t("calendarTextSeries")}></calendar-feed>
    `;
  }
}

customElements.define("series-page", SeriesPage);
