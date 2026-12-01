import { appPath } from "../paths";
import { html } from "lit";
import type { SeriesDetail } from "../../shared/types";
import { Data, api } from "../data";
import { splitGames } from "../format";
import { getParam, setParam, setTitle } from "../router";
import { favourites, t } from "../store";
import { type Option, awaitData, gameList, segmented, standingsTable } from "../templates";
import "./calendar-feed";
import { AppElement } from "./base";

type View = "standings" | "results" | "upcoming";
const PAGE = 30;

export class SeriesPage extends AppElement {
  static properties = {
    seriesId: { type: Number, attribute: "series-id" },
    limit: { state: true },
  };

  seriesId = 0;
  limit = PAGE;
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
    const more = () => (this.limit += PAGE);

    return html`
      <header class="series-head">
        <p class="eyebrow">
          <a href=${appPath(`/competitions?org=${encodeURIComponent(series.organization)}`)}>${series.organization}</a><span aria-hidden="true"> · </span>${series.competition}
        </p>
        <h1>${series.name}</h1>
      </header>
      ${segmented<View>(series.name, view, options, (v) => {
        this.limit = PAGE;
        setParam("view", v);
      })}
      ${view === "standings" ? standingsTable(standings, focus) : ""}
      ${view === "results"
        ? gameList({ games: results, focus, pool: games, order: "desc", empty: t("noResults"), showSeries: false, timeColumn: false, limit: this.limit, onMore: more })
        : ""}
      ${view === "upcoming"
        ? gameList({ games: upcoming, focus, pool: games, order: "asc", empty: t("noUpcoming"), showSeries: false, limit: this.limit, onMore: more })
        : ""}
      <calendar-feed .path=${`/ics/series/${series.id}.ics`} .feedName=${series.name} .note=${t("calendarTextSeries")}></calendar-feed>
    `;
  }
}

customElements.define("series-page", SeriesPage);
