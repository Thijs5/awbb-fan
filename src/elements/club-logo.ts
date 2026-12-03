import type { Id } from "../../shared/types";
import { LitElement, html } from "lit";
import { initials } from "../format";
import { appPath } from "../paths";
import { CREST } from "../templates";

export class ClubLogo extends LitElement {
  static properties = {
    clubId: { attribute: false },
    src: { attribute: false },
    name: { attribute: false },
    size: { attribute: false },
    step: { state: true },
  };

  clubId: Id | null = null;
  src: string | null = null;
  name = "";
  size = 28;
  /** Index into the list of sources; past the end means "show initials". */
  step = 0;

  createRenderRoot() {
    return this;
  }

  willUpdate(changed: Map<string, unknown>) {
    if (changed.has("src") || changed.has("clubId")) this.step = 0;
  }

  private sources(): string[] {
    return [
      // Prebuilt crests exist for AWBB clubs only (numeric ids).
      typeof this.clubId === "number" ? appPath(`/logos/${this.clubId}.webp`) : null,
      this.src ? appPath(this.src) : null,
    ].filter((source): source is string => source !== null);
  }

  render() {
    const size = this.size;
    const source = this.sources()[this.step];
    if (!source) {
      // Initials on a crest, so a club without a logo still reads as a club.
      const font = Math.max(8, Math.round(size * 0.3));
      return html`<span class="logo logo-initials" style="width:${size}px;height:${size}px;font-size:${font}px" aria-hidden="true">
        <svg viewBox="0 0 24 24" width=${size} height=${size}><path d=${CREST} /></svg><span>${initials(this.name)}</span>
      </span>`;
    }
    return html`<img
      class="logo"
      style="width:${size}px;height:${size}px"
      src=${source}
      alt=""
      width=${size}
      height=${size}
      loading="lazy"
      decoding="async"
      @error=${() => this.step++}
    />`;
  }
}

customElements.define("club-logo", ClubLogo);
