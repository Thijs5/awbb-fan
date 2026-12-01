import { html } from "lit";
import type { CircleMarker, Map as LeafletMap } from "leaflet";
import { t } from "../store";
import { AppElement } from "./base";

const VENUE_ZOOM = 15;

export class VenueMap extends AppElement {
  static properties = {
    lat: { attribute: false },
    lng: { attribute: false },
    unavailable: { state: true },
  };

  lat = 0;
  lng = 0;
  private unavailable = false;
  private observer?: IntersectionObserver;
  private map?: LeafletMap;
  private pin?: CircleMarker;

  connectedCallback() {
    super.connectedCallback();
    this.observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      this.observer?.disconnect();
      void this.load();
    });
    this.observer.observe(this);
  }

  disconnectedCallback() {
    this.observer?.disconnect();
    this.map?.remove();
    this.map = undefined;
    this.pin = undefined;
    super.disconnectedCallback();
  }

  protected updated(changed: Map<string, unknown>) {
    if (changed.has("lat") || changed.has("lng")) {
      this.pin?.setLatLng([this.lat, this.lng]);
      this.map?.setView([this.lat, this.lng], VENUE_ZOOM);
    }
    this.labelZoomControls();
  }

  private async load() {
    try {
      const [leaflet] = await Promise.all([import("leaflet"), import("leaflet/dist/leaflet.css")]);
      const target = this.querySelector<HTMLElement>(".venue-map");
      if (!this.isConnected || !target || this.map) return;

      const position: [number, number] = [this.lat, this.lng];
      const map = leaflet.map(target, {
        dragging: false, tapHold: false, doubleClickZoom: false, touchZoom: true, fadeAnimation: false,
      }).setView(position, VENUE_ZOOM);
      this.map = map;

      const handlers = new AbortController();
      // Leave ordinary scrolling to the page. Leaflet handles modified wheels and two-finger touch.
      target.addEventListener("wheel", (event) => {
        if (!event.ctrlKey && !event.metaKey) event.stopImmediatePropagation();
      }, { capture: true, passive: true, signal: handlers.signal });
      target.addEventListener("pointerdown", (event) => {
        if (event.pointerType === "mouse") map.dragging.enable();
        else map.dragging.disable();
      }, { capture: true, signal: handlers.signal });
      map.on("unload", () => handlers.abort());

      map.attributionControl.setPrefix(false);
      leaflet.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      }).addTo(map);
      this.pin = leaflet.circleMarker(position, { radius: 7, className: "venue-map-pin", interactive: false }).addTo(map);
      this.labelZoomControls();
    } catch {
      if (this.isConnected) this.unavailable = true;
    }
  }

  private labelZoomControls() {
    const labels = [
      [".leaflet-control-zoom-in", t("venueMapZoomIn")],
      [".leaflet-control-zoom-out", t("venueMapZoomOut")],
    ];
    for (const [selector, label] of labels) {
      const control = this.querySelector<HTMLElement>(selector);
      if (!control) continue;
      control.title = label;
      control.setAttribute("aria-label", label);
    }
  }

  render() {
    if (this.unavailable) return html`<p class="empty">${t("venueMapUnavailable")}</p>`;
    return html`
      <div class="venue-map" role="region" aria-label=${t("venueMap")} aria-describedby="venue-map-gestures" tabindex="0"></div>
      <p class="venue-map-gestures" id="venue-map-gestures">
        <span class="venue-map-touch-hint">${t("venueMapTouchHint")}</span>
        <span class="venue-map-wheel-hint">${t("venueMapWheelHint")}</span>
      </p>`;
  }
}

customElements.define("venue-map", VenueMap);
