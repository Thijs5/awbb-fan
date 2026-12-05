# ADR 0004 — UI design system and component gallery

- **Status** Accepted
- **Date** 2026-11-30

## Context

The club directory and search rendered the same club information separately, and
three pages each implemented calendar copy feedback. Small changes to markup
and behavior could drift across pages and themes.

## Decision

Use the existing Lit UI as the app’s design system. Theme colors, typography,
spacing, and other shared values live in `src/tokens.css`. Component and layout
styles live in `src/styles.css`. Reusable markup lives in `src/templates.ts`
and related feature templates, such as `src/team-games.ts`. Use a shared Lit
element when a component owns state or behavior, as `calendar-feed` does.

Before building a UI, open the gallery at `/components` and look for a matching
component. Use the same markup, styling and interaction across pages that
present the same kind of information or action. For example, head-to-head
games use the shared fixture and result cards, with an option to place dates
inside each card. Bring any in-scope duplicate onto the shared implementation.
Reuse the component as-is when possible. Extend it with a compatible option
when two callers need the same behavior with different presentation, and keep
existing defaults intact. Create a separate component when the interaction or
semantics differ enough that an extension would complicate the existing one.
Keep page-specific compositions in their feature.

Use a neutral fill or border to indicate selected buttons. Use the soft accent
fill for content highlights.
Use the shared view switcher for compact, mutually exclusive choices within a
view. Use icons with accessible names for familiar layout choices. Use visible
labels for choices such as Highs and Lows. The component gallery shows both forms.
Use a single star toggle with a stable accessible name and pressed state for
club and team favourites. Identify the entity in the header next to the star.

Use the shared `.modal` class for modal dialogs. Below 760px, modals fill the
viewport and account for the device's safe areas. Keep actions accessible while
the content scrolls. Center the dialog at desktop widths.

When switching between related views, keep the switcher and the start of the
content in the same position. Alternate tables share header height, typography
and cell padding. Keep shared columns aligned so ranks and team names stay in
place when switching between Standings and Statistics. Use compact column
labels that fit on one line in each language, with the full description
available to assistive technology or in column help. Verify at 390px and on
desktop.

Build gallery examples with the same templates and elements that pages use.
The gallery loads on demand with fixed sample data and uses the app’s theme and
language controls. Add or update its examples when shared components change,
and verify phone and desktop layouts, including hover and focus behavior.

For a changed control, capture its resting and active states at 390px and on
desktop. Include the open state for disclosures, the selected choice, and
desktop hover and keyboard focus. Review the rendered screenshots alongside
the surrounding controls. Check that icons, type, borders and spacing belong
with their neighbours, that translated labels fit, and that open panels stay
inside the viewport. Update the implementation and recapture any state that
fails this review.

The shared footer identifies BBS as unofficial and labels the federation sites
as data sources. Use the [standard AWBB mark](https://www.awbb.be/wp-content/uploads/2025/04/2425modifstatutaires250329.pdf#page=1)
and the [Basketbal Vlaanderen mark](https://www.basketbal.vlaanderen/). The app
lists the federations as named links with small marks adapted to the current
theme. Marks sit beside their labels, with whitespace between link groups.
A separate source-code row uses the
[GitHub mark](https://brand.github.com/foundations/logo). The app ships the
resized images in its offline shell.

The week switcher shares the schedule's full width. Its arrows align with the
date range, and its status or current-week shortcut sits below that row.

Settings can change the root text size from 90% to 130%. Use relative font
sizes so headings, controls and data respond to that preference, and retain
minimum touch targets and room for scores and long names. Save the choice on
the current device and keep it when visiting a shared link.

Moving focus to the main landmark supports skip navigation and route changes.
The landmark itself has no outline. Interactive controls keep a visible
keyboard-focus ring in the theme accent colour.

## Where to look

| UI | Source |
| --- | --- |
| Palette, type, spacing | `src/tokens.css` |
| Logos, icons, search, filters, tabs, rows, and common states | `src/templates.ts` |
| Match cards, results, and standings | `src/templates.ts`, `src/team-games.ts` |
| Calendar subscriptions and copy feedback | `src/elements/calendar-feed.ts`, `src/elements/copy-button.ts` |
| Language and appearance settings | `src/elements/settings-picker.ts` |
| Match scoreboard and favourite shortcuts | `src/elements/match-page.ts`, `src/elements/home-page.ts` |
| Interactive examples | `src/elements/components-page.ts` |
