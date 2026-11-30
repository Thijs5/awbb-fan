# awbb-fan

Unofficial fan app for basketball in Wallonia-Brussels (AWBB): your club's
fixtures, live results, standings, and a calendar feed for your phone.
FR / NL / EN, built for phones first.

> Not affiliated with the AWBB. Data comes from the public pages of
> [awbb.be](https://www.awbb.be).

## Features

- Pick a favourite club; it becomes your home screen.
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
```

## Development

```sh
npm install
npm run dev
```

See [AGENTS.md](AGENTS.md) for commands, architecture and project rules, and
[docs/adr](docs/adr) for design decisions.

## Deployment (Cloudflare, free tier)

1. Create a Cloudflare API token with the *Edit Cloudflare Workers* template.
2. Add repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
3. Pushes to `main` deploy automatically after the tests pass; every Monday the
   logos are rebuilt and redeployed.

Or deploy from your machine: `npx wrangler login && npm run deploy`.
