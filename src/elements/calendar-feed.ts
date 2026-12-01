import { html, nothing } from "lit";
import { appPath } from "../paths";
import { lang, t } from "../store";
import { icons } from "../templates";
import { AppElement } from "./base";

export class CalendarFeed extends AppElement {
  private static nextId = 0;

  static properties = {
    path: { type: String },
    note: { type: String },
    copiedUrl: { state: true },
    expanded: { state: true },
  };

  path = "";
  note: string | null = null;
  private copiedUrl: string | null = null;
  private expanded = false;
  private readonly optionsId = `calendar-options-${++CalendarFeed.nextId}`;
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

  private closeOnEscape(event: KeyboardEvent) {
    if (!this.expanded || event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    this.expanded = false;
    this.querySelector<HTMLButtonElement>(".calendar-toggle")?.focus();
  }

  private provider(icon: string, label: string, href: string, external = false) {
    return html`<a class="calendar-provider" href=${href} target=${external ? "_blank" : nothing} rel=${external ? "noopener" : nothing}
      data-testid=${external ? nothing : "calendar-default"}>
      <img src=${appPath(`/brand/calendar/${icon}.jpg`)} width="24" height="24" alt="" loading="lazy" />
      <span>${label}</span>
      ${external ? html`<span aria-hidden="true">↗</span>` : nothing}
    </a>`;
  }

  render() {
    const sep = this.path.includes("?") ? "&" : "?";
    const https = `${location.origin}${appPath(this.path)}${sep}lang=${lang.get()}`;
    const webcal = https.replace(/^https?:/, "webcal:");
    const copied = this.copiedUrl === https;
    return html`<aside class="calendar-card" aria-label=${t("calendarTitle")} @keydown=${this.closeOnEscape}>
      <div class="calendar-icon" aria-hidden="true">${icons.calendar()}</div>
      <div class="calendar-body">
        <h2>${t("calendarTitle")}</h2>
        <p>${t("calendarText")} ${this.note ?? nothing}</p>
        <div class="calendar-actions">
          <button type="button" class="button button-primary calendar-toggle" aria-expanded=${this.expanded}
            aria-controls=${this.optionsId} @click=${() => (this.expanded = !this.expanded)} data-testid="subscribe">
            ${t("subscribe")} ${icons.chevron()}
          </button>
          <button type="button" class="button" @click=${() => this.copy(https)} data-testid="copy-link">${copied ? t("copied") : t("copyLink")}</button>
        </div>
        <span class="visually-hidden" role="status">${copied ? t("copied") : nothing}</span>
        <ul class="calendar-options" id=${this.optionsId} ?hidden=${!this.expanded}>
          <li>
            ${this.provider("apple", t("calendarApple"), webcal)}
          </li>
          <li>
            ${this.provider("google", t("calendarGoogle"), "https://calendar.google.com/calendar/u/0/r/settings/addbyurl", true)}
            <p>${t("calendarGoogleHelp")}</p>
          </li>
          <li>
            ${this.provider("outlook", "Outlook", "https://outlook.live.com/calendar/", true)}
            <p>${t("calendarOutlookHelp")}</p>
            <p><a href="https://outlook.office.com/calendar/" target="_blank" rel="noopener">${t("calendarOutlookWork")} <span aria-hidden="true">↗</span></a></p>
          </li>
        </ul>
      </div>
    </aside>`;
  }
}

customElements.define("calendar-feed", CalendarFeed);
