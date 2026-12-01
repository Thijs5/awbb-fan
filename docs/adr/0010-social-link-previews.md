# ADR 0010 — Social link previews

- **Status:** Accepted
- **Date:** 2026-12-01

## Context

Messaging and social apps read the initial HTML when someone shares a URL.
The app renders its page content in JavaScript, so its HTML needs to carry the
preview separately.

## Decision

Apache routes public page URLs to the PHP share slice. It adds Open Graph and
X Card metadata to the built HTML shell. The canonical preview URL identifies
the public page and the image URL includes the deployment mount. The shared
link keeps the view parameters used by the app.

The share slice reads mapped public data through the existing AWBB queries and
SQLite cache. It draws JPEGs with GD and FreeType using the app's typography,
light palette and prebuilt club crests. The match scoreboard includes the
teams, score or tip-off, and series. Match captions carry the venue, while
the image's alternative text carries the full matchup. The JPEG URL changes
when the preview data changes. Unknown pages, upstream failures and servers
without the image runtime use the general AWBB image and text metadata.

The match page shares its URL and appends a separate Google Maps Directions
URL when the venue is known. It uses the device share sheet or the existing
clipboard control. The chat client determines which link it expands and where
it places the preview.

## Consequences

The original built `index.html` stays available for service-worker integrity
checks and offline use. The HTML for a direct page visit can reflect new
results as the AWBB cache refreshes. Social apps control when they refresh
a preview they already cached.
