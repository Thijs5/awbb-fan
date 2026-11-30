import { html } from "lit";
import type { Game, SeriesDetail } from "../../shared/types";
import { Data, api } from "../data";
import { belgianToday } from "../format";
import { getParam, setParam, setTitle } from "../router";
import { favourite, t } from "../store";
import { type Option, awaitData, gameList, segmented, standingsTable } from "../templates";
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
    const fav = favourite.get();
    const today = belgianToday();
    const isResult = (g: Game) => g.status === "played" || g.date < today;
    const results = games.filter(isResult);
    const upcoming = games.filter((g) => !isResult(g));

    const options: Option<View>[] = [];
    if (standings.length) options.push({ value: "standings", label: t("standings") });
    options.push({ value: "results", label: t("results"), count: results.length });
    options.push({ value: "upcoming", label: t("upcoming"), count: upcoming.length });
    const view = (options.find((o) => o.value === getParam("view")) ?? options[0]).value;
    const more = () => (this.limit += PAGE);

    return html`
      <header class="series-head">
        <p class="eyebrow">
          <a href="/competitions?org=${encodeURIComponent(series.organization)}">${series.organization}</a><span aria-hidden="true"> · </span>${series.competition}
        </p>
        <h1>${series.name}</h1>
      </header>
      ${segmented<View>(series.name, view, options, (v) => {
        this.limit = PAGE;
        setParam("view", v);
      })}
      ${view === "standings" ? standingsTable(standings, fav) : ""}
      ${view === "results"
        ? gameList({ games: results, clubId: fav, order: "desc", empty: t("noResults"), showSeries: false, timeColumn: false, limit: this.limit, onMore: more })
        : ""}
      ${view === "upcoming"
        ? gameList({ games: upcoming, clubId: fav, order: "asc", empty: t("noUpcoming"), showSeries: false, limit: this.limit, onMore: more })
        : ""}
    `;
  }
}

customElements.define("series-page", SeriesPage);
