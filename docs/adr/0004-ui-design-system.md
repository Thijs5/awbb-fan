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
and related feature templates, such as `src/team-results.ts`. Use a shared Lit
element when a component owns state or behavior, as `calendar-feed` does.

Before building a UI, open the gallery at `/components` and look for a matching
component. Reuse it as-is when possible. Extend it with a compatible option
when two callers need the same behavior with different presentation, and keep
existing defaults intact. Create a separate component when the interaction or
semantics differ enough that an extension would complicate the existing one.
Keep page-specific compositions in their feature.

Build gallery examples with the same templates and elements that pages use.
The gallery loads on demand with fixed sample data and uses the app’s theme and
language controls. Add or update its examples when shared components change,
and verify phone and desktop layouts, including hover and focus behavior.

## Where to look

| UI | Source |
| --- | --- |
| Palette, type, spacing | `src/tokens.css` |
| Logos, icons, search, filters, tabs, rows, and common states | `src/templates.ts` |
| Match cards, results, and standings | `src/templates.ts`, `src/team-results.ts` |
| Calendar subscriptions and copy feedback | `src/elements/calendar-feed.ts` |
| Match scoreboard and favourite-club switcher | `src/elements/match-page.ts`, `src/elements/home-page.ts` |
| Interactive examples | `src/elements/components-page.ts` |
