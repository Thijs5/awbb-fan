import { html, nothing } from "lit";
import { icons } from "../templates";
import { AppElement } from "./base";

export class CopyButton extends AppElement {
  static properties = {
    value: { type: String },
    label: { type: String },
    copiedLabel: { type: String },
    shareLabel: { type: String },
    iconOnly: { type: Boolean },
    testId: { type: String },
    copiedValue: { state: true },
  };

  value = "";
  label = "";
  copiedLabel = "";
  shareLabel = "";
  iconOnly = false;
  testId = "";
  private copiedValue: string | null = null;
  private resetTimer?: ReturnType<typeof setTimeout>;

  disconnectedCallback() {
    clearTimeout(this.resetTimer);
    this.copiedValue = null;
    super.disconnectedCallback();
  }

  private async copy() {
    const value = this.value;
    if (this.canShare(value)) {
      try {
        await navigator.share({ text: value });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      if (this.isConnected && this.value === value) window.prompt(this.label, value);
      return;
    }
    if (!this.isConnected || this.value !== value) return;
    clearTimeout(this.resetTimer);
    this.copiedValue = value;
    this.resetTimer = setTimeout(() => (this.copiedValue = null), 2500);
  }

  private canShare(value: string) {
    return !!this.shareLabel && typeof navigator.share === "function" && navigator.canShare?.({ text: value }) !== false;
  }

  render() {
    const copied = this.copiedValue === this.value;
    const feedback = copied ? this.copiedLabel : this.canShare(this.value) ? this.shareLabel : this.label;
    return html`<button type="button" class=${this.iconOnly ? "button copy-icon" : "button"}
      aria-label=${this.iconOnly ? this.label : nothing} title=${this.iconOnly ? feedback : nothing}
      ?data-copied=${copied} data-testid=${this.testId || nothing} @click=${this.copy}>
      ${this.iconOnly ? (copied ? icons.check() : icons.copy()) : feedback}
    </button><span class="visually-hidden" role="status">${copied ? this.copiedLabel : nothing}</span>`;
  }
}

customElements.define("copy-button", CopyButton);
