# ADR 0009 — Cooperative gestures on venue maps

- **Status:** Accepted
- **Date:** 2026-12-01

## Context

The venue map is part of match details. Ordinary swipes and wheel events should
scroll the page even when they start over the map.

## Decision

Render the venue map in the app with Leaflet. Initialize the map and request
OpenStreetMap raster tiles when the map enters the viewport. Keep attribution
visible and let the browser honour the tile server's cache headers.

Touch zoom and pan use two fingers. Mouse users can drag and use Ctrl or Command
with the scroll wheel. Leaflet's zoom controls and keyboard navigation also
work. The position and zoom are temporary interaction state. The venue address
and directions link remain available when the device is offline.
