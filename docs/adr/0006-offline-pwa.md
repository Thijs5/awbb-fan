# ADR 0006 — Offline app shell and data

- **Status** Accepted
- **Date** 2026-12-01

## Context

People open AWBB in sports halls with unreliable reception. A previous visit
should be enough to open the app and see the games or standings they used online.

## Decision

Vite inventories the production HTML, bundles, fonts and core branding for the
service worker. The worker precaches these files together and checks the HTML
against the build's digest before activating. The deployment uploads the worker
after its shell. A successful activation removes earlier shell caches under the
same mount and offers open tabs a reload. Navigations use the cached shell, and
the worker checks for new builds on subsequent online visits.

The data controller uses the browser Cache API to display the last successful
response immediately, then refreshes that endpoint in the background. Browser
HTTP cache directives and the backend's SQLite TTLs still apply. The controller
explains when the app is showing saved data because the device has no connection
or a refresh failed. A view with one saved response can show its response date.
The cache is scoped to the app's mount and versioned independently
of the shell, so updates preserve offline data as long as the API shape is
compatible. Data must have been viewed online before it can be used offline.

API entries come from the app's own slim JSON endpoints when the user requests
them. Background logo preloading uses local data to prioritise favourites and
their opponents, and respects Data Saver and slow network settings.
