# ADR 0008 — Share UI state through the URL

- **Status:** Accepted
- **Date:** 2026-12-01

## Context

A link should open the same screen the sender was looking at, including the
selected tab, filters, and toggles. A bookmarked screen should restore those
choices after reload. Visitors keep their own language preference.

## Decision

Use the path for the page or resource and query parameters for its view state.
Render the controls and content from the URL on initial load and when the
browser moves through history. Omit default values for concise links and fall
back to the default for invalid values. Preserve other view parameters when
changing a single control.

Push history entries for deliberate screen changes, such as selecting a tab
or changing a filter. Replace the current entry for intermediate input, such as
typing a search query. An explicit theme travels with in-app navigation.
Links without a theme use the visitor's device preference.

Language, favourites, and installation preferences stay on the visitor's
device. Home lists the visitor's own saved clubs and teams as shortcuts to
public pages. Those pages use the same URL state for every visitor. Focus,
hover, scroll position, open menus and dialogs, and movements inside an
embedded map are transient interactions.

Legacy Home links with an explicit favourite selection redirect to the public
page when the selection still exists on the device. Past-season teams stay on
the Favourites screen. Legacy directory filters redirect to the public club
directory.

## Consequences

New controls that change the displayed view need a URL representation and
coverage for opening the link directly. Browser history should restore the
same control selection and content.

### 2026-12-03 — Competition selection

Club and team game lists share a competition checklist in a dialog beneath the
Upcoming and Results tabs when there are at least two competitions. This keeps
the filter compact while allowing visitors to see games from several
competitions together. Reset clears the draft and Apply commits it. Closing the
dialog discards the draft.

A comma-separated `series` query parameter carries the applied selection
between tabs and in shared links. Existing single-ID links keep working.
Ignore IDs outside the available competitions. An empty selection shows all
competitions.

The checklist opens full-screen on phones and includes a text search for long
lists. Search only changes which options are visible. Checked options remain
selected while hidden, and the search text stays inside the dialog.

The primary action shows the checked count, including options hidden by search.
It reads Show all when none or every competition is checked.
