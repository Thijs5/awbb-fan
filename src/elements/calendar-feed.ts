import { html, nothing } from "lit";
import { appPath } from "../paths";
import { lang, t } from "../store";
import { icons } from "../templates";
import { AppElement } from "./base";

export class CalendarFeed extends AppElement {
  static properties = {
    path: { type: String },
    note: { type: String },
    copiedUrl: { state: true },
  };

  path = "";
  note: string | null = null;
  private copiedUrl: string | null = null;
  private resetTimer: ReturnType<typeof setTimeout> | undefined;

  disconnectedCallback() {
    clearTimeout(this.resetTimer);
    this.copiedUrl = null;
    super.disconnectedCallback();
  }

  private async copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt(t("copyLink"), url);
      return;
    }
    if (!this.isConnected) return;
    clearTimeout(this.resetTimer);
    this.copiedUrl = url;
    this.resetTimer = setTimeout(() => (this.copiedUrl = null), 2500);
  }

  render() {
    const sep = this.path.includes("?") ? "&" : "?";
    const https = `${location.origin}${appPath(this.path)}${sep}lang=${lang.get()}`;
    const webcal = https.replace(/^https?:/, "webcal:");
    return html`<aside class="calendar-card" aria-label=${t("calendarTitle")}>
      <div class="calendar-icon" aria-hidden="true">${icons.calendar()}</div>
      <div class="calendar-body">
        <h2>${t("calendarTitle")}</h2>
        <p>${t("calendarText")} ${this.note ?? nothing}</p>
        <div class="calendar-actions">
          <a class="button button-primary" href=${webcal} data-testid="subscribe">${t("subscribe")}</a>
          <button class="button" @click=${() => this.copy(https)} data-testid="copy-link">${this.copiedUrl === https ? t("copied") : t("copyLink")}</button>
        </div>
        <p class="hint">${t("calendarHelp")}</p>
      </div>
    </aside>`;
  }
}

customElements.define("calendar-feed", CalendarFeed);
