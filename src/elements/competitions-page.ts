import { html } from "lit";
import type { Series } from "../../shared/types";
import { Data, api } from "../data";
import { getParam, setParam, setTitle } from "../router";
import { t } from "../store";
import { awaitData, chips, emptyState, filterCount, linkedRow, normalize, searchField } from "../templates";
import { AppElement } from "./base";

const ORG_ORDER = [
  "National", "AWBB", "Bxl-BW", "Hainaut", "Liège", "Luxembourg", "Namur",
  "VBL", "Antwerpen", "Limburg", "Oost-Vlaanderen", "Vlaams-Brabant", "West-Vlaanderen",
];

export class CompetitionsPage extends AppElement {
  private data = new Data<Series[]>(this);

  render() {
    setTitle(t("competitions"));
    return html`<div class="page">
      <h1 class="page-title">${t("competitions")}</h1>
      ${awaitData(this.data.use(api.seriesList), (list) => this.browser(list))}
    </div>`;
  }

  private browser(list: Series[]) {
    const wanted = getParam("org");
    const orgs = [...new Set(list.map((s) => s.organization))].sort((a, b) => {
      const ia = ORG_ORDER.indexOf(a);
      const ib = ORG_ORDER.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
    });
    const org = orgs.find((value) => value === wanted) ?? null;
    const query = getParam("q") ?? "";
    const q = normalize(query.trim());
    const map = new Map<string, Series[]>();
    for (const s of list) {
      if (org && s.organization !== org) continue;
      if (q && !normalize(`${s.name} ${s.shortName} ${s.competition}`).includes(q)) continue;
      const key = s.competition || "—";
      map.set(key, [...(map.get(key) ?? []), s]);
    }
    const groups = [...map.entries()]
      .map(([name, items]) => ({
        name,
        order: Math.min(...items.map((i) => i.competitionOrder)),
        items: items.sort(
          (a, b) => a.divisionOrder - b.divisionOrder || a.order - b.order || a.name.localeCompare(b.name, "fr", { numeric: true }),
        ),
      }))
      .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, "fr"));

    return html`
      ${searchField(query, t("searchSeries"), (v) => setParam("q", v, { replace: true }))}
      ${chips<string>(t("competitions"), org, [{ value: null, label: t("allProvinces") }, ...orgs.map((o) => ({ value: o, label: o }))], (v) =>
        setParam("org", v),
      )}
      ${filterCount(groups.reduce((sum, group) => sum + group.items.length, 0))}
      ${groups.length === 0 ? emptyState(t("noSeries")) : ""}
      ${groups.map(
        (g) => html`<section class="group">
          <h2 class="group-title">${g.name}<span class="group-count">${g.items.length}</span></h2>
          <ul class="list">
            ${g.items.map(
              (s) => html`<li>
                ${linkedRow({ href: `/series/${s.id}`, title: s.name, subtitle: org ? undefined : s.organization, compact: true, testId: "series-row" })}
              </li>`,
            )}
          </ul>
        </section>`,
      )}
    `;
  }
}

customElements.define("competitions-page", CompetitionsPage);
