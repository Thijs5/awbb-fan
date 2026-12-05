import { html, LitElement, nothing } from "lit";
import { LANGS } from "../i18n";
import { lang, setLang, t, Watch } from "../store";
import { icons } from "../templates";
import { setThemeMode, themeMode, themeModes, type ThemeMode } from "../theme";
import { defaultTextSize, maxTextSize, minTextSize, setTextSize, textSize, textSizeStep } from "../text-size";

export class SettingsPicker extends LitElement {
  constructor() {
    super();
    new Watch(this, [lang, themeMode, textSize]);
  }

  createRenderRoot() {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    document.addEventListener("pointerdown", this.dismissOutside, true);
  }

  disconnectedCallback() {
    document.removeEventListener("pointerdown", this.dismissOutside, true);
    super.disconnectedCallback();
  }

  private dismissOutside = (event: PointerEvent) => {
    if (!this.contains(event.target as Node)) this.close();
  };

  private close(restoreFocus = false) {
    const details = this.querySelector("details");
    if (!details?.open) return;
    details.open = false;
    if (restoreFocus) details.querySelector("summary")?.focus({ preventScroll: true });
  }

  private onKeyDown(event: KeyboardEvent) {
    if (event.key !== "Escape" || !(event.currentTarget as HTMLDetailsElement).open) return;
    event.preventDefault();
    this.close(true);
  }

  private onFocusOut(event: FocusEvent) {
    if (event.relatedTarget && !this.contains(event.relatedTarget as Node)) this.close();
  }

  private select(mode: ThemeMode) {
    setThemeMode(mode);
    this.close(true);
  }

  render() {
    const current = themeMode.get();
    const size = textSize.get();
    const labels = { auto: t("themeAuto"), light: t("themeLight"), dark: t("themeDark") };
    const modeIcons = { auto: icons.contrast, light: icons.sun, dark: icons.moon };
    return html`<details class="settings-picker" @keydown=${this.onKeyDown} @focusout=${this.onFocusOut}>
      <summary class="settings-trigger" aria-label=${t("settings")} title=${t("settings")} data-testid="settings-trigger">
        ${icons.settings()}
      </summary>
      <div class="settings-panel">
        <fieldset class="settings-language">
          <legend>${t("language")}</legend>
          <div class="language-options">
            ${LANGS.map((language) => html`<button type="button" aria-pressed=${lang.get() === language} @click=${() => {
              setLang(language);
              this.close(true);
            }}>${language.toUpperCase()}</button>`)}
          </div>
        </fieldset>
        <fieldset class="settings-theme">
          <legend>${t("theme")}</legend>
          ${themeModes.map((mode) => html`
            <button type="button" aria-pressed=${mode === current} @click=${() => this.select(mode)}>
              ${modeIcons[mode]()} <span>${labels[mode]}</span> ${mode === current ? icons.check() : nothing}
            </button>
          `)}
        </fieldset>
        <fieldset class="settings-text-size">
          <legend>${t("textSize")}</legend>
          <div class="text-size-controls">
            <button type="button" aria-label=${t("decreaseTextSize")} aria-disabled=${size === minTextSize}
              @click=${() => setTextSize(size - textSizeStep)}>${icons.minus()}</button>
            <button type="button" class="text-size-reset" aria-label=${t("resetTextSize", { size: String(size) })}
              title=${t("resetTextSize", { size: String(size) })} aria-disabled=${size === defaultTextSize}
              @click=${() => setTextSize(defaultTextSize)}>${size}%</button>
            <button type="button" aria-label=${t("increaseTextSize")} aria-disabled=${size === maxTextSize}
              @click=${() => setTextSize(size + textSizeStep)}>${icons.plus()}</button>
          </div>
          <span class="visually-hidden" role="status">${size}%</span>
        </fieldset>
      </div>
    </details>`;
  }
}

customElements.define("settings-picker", SettingsPicker);
