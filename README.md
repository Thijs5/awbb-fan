# awbb-fan

Unofficial fan app for basketball in Wallonia-Brussels (AWBB): your club's
fixtures, live results, standings, and a calendar feed for your phone.
FR / NL / EN, built for phones first.

> Not affiliated with the AWBB. Data comes from the public pages of
> [awbb.be](https://www.awbb.be).

## Features

- Save shortcuts to favourite clubs and teams on the home screen.
- Use the header search to find clubs by name or town and jump to their teams.
- Upcoming games and results per club, filterable per team (P2D A, U14H, …).
- Standings with form, and all series by province.
- **Calendar subscription** (`webcal://`) per club or per team: games appear in
  Google Calendar / Apple Calendar / Outlook and update with scores.
- Club logos are prebuilt as tiny WebP files and preloaded in the background,
  so they show instantly and offline.

## Calendar feeds

```
https://<host>/ics/club/<clubId>.ics?lang=fr|nl|en
https://<host>/ics/club/<clubId>.ics?teams=<teamId>,<teamId>
https://<host>/ics/team/<teamId>.ics
https://<host>/ics/series/<seriesId>.ics      (a whole competition)
```

Events carry as much as possible in their notes: result or status, previous
meeting, standings, kit colours, full venue address with directions, and links
back to the app.

## Development

The [component gallery](http://localhost:5173/components) shows the app’s shared
UI in light and dark mode using sample data. See [ADR 0004](docs/adr/0004-ui-design-system.md)
for where components and tokens live and how to extend them.

Requires Docker.

```sh
npm install          # editor tooling, typecheck, tests
docker compose up    # http://localhost:5173
```

See [AGENTS.md](AGENTS.md) for commands, architecture and project rules, and
[docs/adr](docs/adr) for design decisions.

## Self-hosting

The app is one Docker image: Apache + PHP 8.4 serving the built frontend and
the API, with an SQLite cache in a volume.

```sh
docker run -d --name awbb-fan -p 8080:80 -v awbb-fan-data:/var/www/data \
  --restart unless-stopped ghcr.io/thijs5/awbb-fan:latest
```

Works on any Docker host, including a Synology NAS (Container Manager). Put it
behind a reverse proxy with HTTPS (needed for the service worker and calendar
subscriptions on iOS).

Without Docker: any host with PHP ≥ 8.2 and the `pdo_sqlite`, `curl` and
(optionally) `gd` + `intl` extensions. GD with JPEG and FreeType support
enables page-specific social preview images. Upload the contents of `dist/`
(`npm run build`) plus the `server/` folder into the web root; Apache with
`mod_rewrite` uses the included `.htaccess`. Settings can go in
`server/config.php` (see `server/src/Infrastructure/Config.php`).

### Release deployment at /basket-belgium-scores

The [FTPS workflow](.github/workflows/deploy.yml) tests pushed release tags and
deploys them to `https://www.dickmans.be/basket-belgium-scores/`. To redeploy a tag, run **Deploy
over FTPS** from Actions and enter the release tag. The workflow uploads the
built frontend and the production PHP files. The server keeps its SQLite cache
and any local configuration.

Configure `FTP_HOST`, `FTP_USERNAME`, and `FTP_PATH` in the GitHub
`production` environment, with `FTP_PASSWORD` as a secret. The path is relative
to the FTPS account's filesystem root. Use `/` only for an account whose root
is the AWBB web directory. `FTP_PORT` defaults to 21.

Set `APP_URL` to the public site URL. The workflow uses its path for assets,
routing, and deployment verification. For a local build at the production
mount, run `AWBB_BASE=/basket-belgium-scores/ npm run build`.

### Analytics (optional)

Off by default. To count page views with [GoatCounter](https://www.goatcounter.com),
build with its endpoint:

- FTPS deploy: set the `GOATCOUNTER_URL` variable in the GitHub `production`
  environment, e.g. `https://<code>.goatcounter.com/count`.
- Docker: `docker build --build-arg GOATCOUNTER_URL=https://<code>.goatcounter.com/count -t awbb-fan .`
- Local build: `VITE_GOATCOUNTER_URL=https://<code>.goatcounter.com/count npm run build`

The app sets no cookies and stores nothing on the device. It sends the page
path without query parameters and the page title (a club, team or competition
name), and a device class (phone, tablet or desktop) instead of the screen
size. The footer mentions the anonymous statistics
in builds that count. It respects Do Not Track and Global Privacy
Control. Counting never runs in development or tests and never blocks the app.
See [ADR 0012](docs/adr/0012-privacy-friendly-analytics.md).

### Calls to awbb.be

Data is cached in SQLite and refreshed in the background: game lists every 5
minutes on match days and up to every 6 hours otherwise, club and series lists
daily, venues weekly. If awbb.be is unavailable the last good data is served.
A budget (default 60 calls/minute, `UPSTREAM_BUDGET`) caps the load we can put
on awbb.be. Every call is logged in the `upstream_log` table.
