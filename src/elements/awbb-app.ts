import { appPath, appRelativePath } from "../paths";
import { html, nothing, type TemplateResult } from "lit";
import { until } from "lit/directives/until.js";
import { interceptLinks, isPlainClick, navigate, setTitle } from "../router";
import { t, Watch } from "../store";
import { appNotice, awaitData, icons } from "../templates";
import { appUpdate, dismissInstallHint, installApp, installHint } from "../pwa";
import { AppElement } from "./base";
import { ID_PATTERN } from "../../shared/games";
import { analyticsConfigured } from "../analytics";
import "./club-logo";
import "./club-page";
import "./clubs-page";
import "./competitions-page";
import "./series-page";
import "./team-page";
import "./match-page";
import "./home-page";
import "./search-page";
import "./settings-picker";

/** `/club/<id>`, `/match/<id>/<id>`…: captures each id. */
const route = (page: string, ids = 1) => new RegExp(`^/${page}${`/(${ID_PATTERN})`.repeat(ids)}$`);

export class AwbbApp extends AppElement {
  private componentGallery?: Promise<TemplateResult>;
  private renderedPath = location.pathname;
  private restoreSearchFocus = false;

  constructor() {
    super();
    new Watch(this, [appUpdate, installHint]);
  }

  connectedCallback() {
    super.connectedCallback();
    interceptLinks(this);
    document.addEventListener("keydown", this.onSearchEscape);
  }

  disconnectedCallback() {
    document.removeEventListener("keydown", this.onSearchEscape);
    super.disconnectedCallback();
  }

  protected updated() {
    if (location.pathname === this.renderedPath) return;
    this.renderedPath = location.pathname;
    const target = this.restoreSearchFocus ? ".search-button" : "main";
    this.restoreSearchFocus = false;
    this.querySelector<HTMLElement>(target)?.focus({ preventScroll: true });
  }

  private onSearchEscape = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || event.defaultPrevented || event.isComposing || location.pathname !== appPath("/search")) return;
    event.preventDefault();
    this.closeSearch();
  };

  private onSearchClick(event: MouseEvent) {
    if (!isPlainClick(event)) return;
    event.preventDefault();
    if (location.pathname === appPath("/search")) this.closeSearch();
    else navigate(appPath("/search"), { state: { searchBackSteps: 1 } });
  }

  private closeSearch() {
    if (this.restoreSearchFocus) return;
    this.restoreSearchFocus = true;
    if (history.state?.searchBackSteps) history.go(-history.state.searchBackSteps);
    else navigate(appPath("/"), { replace: true });
  }

  private page() {
    const path = appRelativePath(location.pathname) ?? "";
    let m: RegExpMatchArray | null;
    if (path === "/components") {
      this.componentGallery ??= import("./components-page").then(
        () => html`<components-page></components-page>`,
        () => html`${awaitData({ state: "error", notFound: false, retry: () => location.reload() }, () => "")}`,
      );
      return { section: "", el: until(this.componentGallery, awaitData({ state: "loading" }, () => html``)) };
    }
    if (path === "/") return { section: "home", el: html`<home-page></home-page>` };
    if (path === "/search") return { section: "search", el: html`<search-page></search-page>` };
    if (path === "/clubs") return { section: "clubs", el: html`<clubs-page></clubs-page>` };
    if ((m = path.match(route("club")))) {
      return { section: "clubs", el: html`<club-page club-id=${m[1]}></club-page>` };
    }
    if (path === "/competitions") return { section: "competitions", el: html`<competitions-page></competitions-page>` };
    if ((m = path.match(route("series")))) return { section: "competitions", el: html`<series-page series-id=${m[1]}></series-page>` };
    if ((m = path.match(route("team")))) return { section: "clubs", el: html`<team-page team-id=${m[1]}></team-page>` };
    if ((m = path.match(route("match", 2)))) {
      return { section: "competitions", el: html`<match-page series-id=${m[1]} game-id=${m[2]}></match-page>` };
    }
    setTitle(null);
    return {
      section: "",
      el: html`<div class="page state"><p>${t("notFound")}</p><a class="button" href=${appPath("/")}>${t("backHome")}</a></div>`,
    };
  }

  render() {
    const { section, el } = this.page();
    const nav = [
      { key: "home", href: "/", label: t("favourites"), icon: icons.home() },
      { key: "clubs", href: "/clubs", label: t("clubs"), icon: icons.clubs() },
      { key: "competitions", href: "/competitions", label: t("competitions"), icon: icons.trophy() },
    ];
    const install = installHint.get();
    const update = appUpdate.get();
    const searching = section === "search";
    const searchLabel = t(searching ? "closeSearch" : "search");
    const navLink = (n: (typeof nav)[number], withIcon: boolean) =>
      html`<a href=${appPath(n.href)} class=${section === n.key ? "is-active" : ""} aria-current=${section === n.key ? "page" : "false"}
        >${withIcon ? n.icon : ""}${withIcon ? html`<span>${n.label}</span>` : n.label}</a
      >`;

    return html`
      <a class="skip-link" href="#main">${t("skipMain")}</a>
      <header class="topbar">
        <div class="topbar-inner">
          <a href=${appPath("/")} class="brand" aria-label="BBS · Belgium Basket Scores"
            ><img class="brand-logo" src=${appPath("/icon.svg")} alt="" width="32" height="32" /><span class="brand-name" aria-hidden="true">BBS</span></a
          >
          <nav class="topnav" aria-label="Navigation">${nav.map((n) => navLink(n, false))}</nav>
          <div class="topbar-actions">
            <a href=${appPath(searching ? "/" : "/search")} class=${"search-button" + (searching ? " is-active" : "")}
              aria-label=${searchLabel} title=${searchLabel} data-testid="search-button" @click=${this.onSearchClick}
              >${searching ? icons.close() : icons.search()}</a
            >
            <settings-picker></settings-picker>
          </div>
        </div>
      </header>
      <main id="main" tabindex="-1">
        ${update || install ? html`<div class="app-notices">
          ${update ? appNotice(t("appUpdate"), html`<button class="button" type="button" @click=${() => location.reload()}>${t("reload")}</button>`) : nothing}
          ${install ? appNotice(t("installTitle"), html`
            ${install === "native" ? html`<button class="button" type="button" @click=${installApp}>${t("install")}</button>` : nothing}
            <button type="button" class="link-button" @click=${dismissInstallHint}>${t("dismiss")}</button>
          `, install === "ios" ? t("installIos") : undefined) : nothing}
        </div>` : nothing}
        ${el}
      </main>
      <footer class="footer">
        <div class="footer-inner">
          <div class="footer-about">
            <p class="footer-name">Belgium Basket Scores</p>
            <p>${t("footer")}</p>
            ${analyticsConfigured() ? html`<p class="footer-stats">${t("footerStats")}</p>` : nothing}
          </div>
          <div class="footer-links">
            <nav aria-labelledby="footer-sources">
              <h2 class="footer-title" id="footer-sources">${t("footerSources")}</h2>
              <a class="footer-link" href="https://www.awbb.be/">
                <span>AWBB</span>
                <img class="footer-awbb-light footer-mark-light" src=${appPath("/brand/awbb-standard.webp")} alt="" width="47" height="24" loading="lazy" />
                <img class="footer-awbb-dark footer-mark-dark" src=${appPath("/brand/awbb-standard-dark.webp")} alt="" width="47" height="24" loading="lazy" />
              </a>
              <a class="footer-link" href="https://www.basketbal.vlaanderen/">
                <span>Basketbal Vlaanderen</span>
                <img class="footer-mark-light" src=${appPath("/brand/basketbal-vlaanderen.webp")} alt="" width="74" height="20" loading="lazy" />
                <img class="footer-mark-dark" src=${appPath("/brand/basketbal-vlaanderen-dark.webp")} alt="" width="74" height="20" loading="lazy" />
              </a>
            </nav>
            <a class="footer-link footer-repository" href="https://github.com/Thijs5/awbb-fan">
              <span>${t("footerCode")}</span>
              <img class="footer-mark-light" src=${appPath("/brand/github.webp")} alt="GitHub" width="79" height="18" loading="lazy" />
              <img class="footer-mark-dark" src=${appPath("/brand/github-dark.webp")} alt="GitHub" width="79" height="18" loading="lazy" />
            </a>
          </div>
        </div>
      </footer>
      <nav class="tabbar" aria-label="Navigation">${nav.map((n) => navLink(n, true))}</nav>
    `;
  }
}

customElements.define("awbb-app", AwbbApp);
