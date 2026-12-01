import { html, nothing } from "lit";
import { appPath } from "../paths";
import { getParam, setParam } from "../router";
import { lang, t } from "../store";
import { icons } from "../templates";
import { AppElement } from "./base";
import "./copy-button";

export class CalendarFeed extends AppElement {
  private static nextId = 0;

  static properties = {
    path: { type: String },
    feedName: { type: String },
    description: { type: String },
    note: { type: String },
    optionsParam: { type: String },
  };

  path = "";
  feedName = "AWBB";
  description: string | null = null;
  note: string | null = null;
  optionsParam = "calendar";
  private readonly optionsId = `calendar-options-${++CalendarFeed.nextId}`;

  private closeOnEscape(event: KeyboardEvent) {
    if (getParam(this.optionsParam) !== "open" || event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    setParam(this.optionsParam, null);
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
    // Keep Copy link available if a provider or device ignores the handoff.
    const google = `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`;
    const outlook = `/calendar/0/addfromweb/?url=${encodeURIComponent(webcal)}&name=${encodeURIComponent(this.feedName)}`;
    const expanded = getParam(this.optionsParam) === "open";
    return html`<aside class="calendar-card" aria-label=${t("calendarTitle")} @keydown=${this.closeOnEscape}>
      <div class="calendar-icon" aria-hidden="true">${icons.calendar()}</div>
      <div class="calendar-body">
        <h2>${t("calendarTitle")}</h2>
        <p>${this.description ?? t("calendarText")} ${this.note ?? nothing}</p>
        <div class="calendar-actions">
          <button type="button" class="button button-primary calendar-toggle" aria-expanded=${expanded}
            aria-controls=${this.optionsId} @click=${() => setParam(this.optionsParam, expanded ? null : "open")} data-testid="subscribe">
            ${t("subscribe")} ${icons.chevron()}
          </button>
          <copy-button .value=${https} .label=${t("copyLink")} .copiedLabel=${t("copied")} .testId=${"copy-link"}></copy-button>
        </div>
        <ul class="calendar-options" id=${this.optionsId} ?hidden=${!expanded}>
          <li>
            ${this.provider("apple", t("calendarApple"), webcal)}
          </li>
          <li>
            ${this.provider("google", t("calendarGoogle"), google, true)}
            <p>${t("calendarGoogleHelp")}</p>
          </li>
          <li>
            ${this.provider("outlook", "Outlook", `https://outlook.live.com${outlook}`, true)}
            <p>${t("calendarOutlookHelp")}</p>
            <p><a href=${`https://outlook.office.com${outlook}`} target="_blank" rel="noopener">${t("calendarOutlookWork")} <span aria-hidden="true">↗</span></a></p>
          </li>
        </ul>
      </div>
    </aside>`;
  }
}

customElements.define("calendar-feed", CalendarFeed);
