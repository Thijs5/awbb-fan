<?php

declare(strict_types=1);

namespace AwbbFan\Basketball;

use AwbbFan\Awbb\Queries as Awbb;
use AwbbFan\Http\Request;
use AwbbFan\Infrastructure\Cache;
use AwbbFan\Vbl\Mapper as VblMapper;
use AwbbFan\Vbl\Queries as Vbl;

/**
 * All Belgian club basketball: AWBB and Basketbal Vlaanderen behind one API
 * for the feature slices (ADR 0011).
 *
 * Numeric ids belong to AWBB, `BVBL…` ids to VBL. National competitions come
 * from VBL, enriched with AWBB's crests, kit colours, venues and team ids.
 */
final class Catalog
{
    private const NATIONAL = 7;

    /** @var array<string, string>|null crests of Flemish clubs, per request */
    private ?array $logos = null;

    /** @var array|null national links, per request */
    private ?array $links = null;

    public function __construct(
        private readonly Awbb $awbb,
        private readonly Vbl $vbl,
        private readonly Cache $cache,
    ) {
    }

    /**
     * VBL's part of a combined list; when VBL fails, AWBB's part is still served.
     * @template T
     * @param callable(): T $load
     * @param T $fallback
     * @return T
     */
    private function optional(callable $load, mixed $fallback): mixed
    {
        try {
            return $load();
        } catch (\Throwable $e) {
            error_log('bbs: VBL unavailable: ' . $e->getMessage());
            return $fallback;
        }
    }

    // ---------- seasons & organisations ----------

    public function seasons(): array
    {
        return $this->awbb->seasons();
    }

    public function currentSeasonId(): int
    {
        return $this->awbb->currentSeasonId();
    }

    public function seasonFrom(Request $request): int
    {
        return $this->awbb->seasonFrom($request);
    }

    /** VBL only serves the current season. */
    private function isCurrent(int $seasonId): bool
    {
        return $seasonId === $this->currentSeasonId();
    }

    public function organizations(): array
    {
        return [...$this->awbb->organizations(), ...VblMapper::organizations()];
    }

    // ---------- clubs ----------

    public function clubs(): array
    {
        // AWBB also lists Flemish clubs that play national competitions; VBL has their full programme.
        // Those keep their AWBB id as an alias, for favourites saved before VBL was added.
        $duplicates = $this->flemishByRef();
        $aliases = [];
        $awbb = [];
        foreach ($this->awbb->clubs() as $c) {
            if ($c['league'] === 'National' && isset($duplicates[$c['ref']])) {
                $aliases[$duplicates[$c['ref']]] = $c['id'];
            } else {
                $awbb[] = $c;
            }
        }
        $flemish = [];
        foreach ($this->optional(fn () => $this->vbl->orgs(), []) as $org) {
            if ($this->vbl->isFlemishClub($org)) {
                $flemish[] = VblMapper::toClub($org, $this->logoOf($org['id'])) + (isset($aliases[$org['id']]) ? ['awbbId' => $aliases[$org['id']]] : []);
            }
        }
        $clubs = [...$awbb, ...$flemish];
        $collator = class_exists(\Collator::class) ? new \Collator('fr_BE') : null;
        usort($clubs, fn ($a, $b) => $collator ? $collator->compare($a['name'], $b['name']) : strcasecmp($a['name'], $b['name']));
        return $clubs;
    }

    public function club(int|string $id): ?array
    {
        if (is_int($id)) {
            return $this->awbb->club($id);
        }
        $org = $this->vbl->org($id);
        return $this->vbl->isFlemishClub($org) ? VblMapper::toClub($org, $this->logoOf($id)) : null;
    }

    /** Flemish club ids by federation number ("stamnummer"), which AWBB stores as the club reference. */
    private function flemishByRef(): array
    {
        $refs = [];
        foreach ($this->optional(fn () => $this->vbl->orgs(), []) as $org) {
            if ($this->vbl->isFlemishClub($org) && $org['ref'] !== null) {
                $refs[$org['ref']] = $org['id'];
            }
        }
        return $refs;
    }

    /** A Flemish club's crest: AWBB's when it has one, else VBL's (which may not exist; the client then shows initials). */
    private function logoOf(string $orgId): string
    {
        return $this->clubLogos()[$orgId] ?? VblMapper::logoPath($orgId);
    }

    /**
     * AWBB crests of Flemish clubs, from AWBB's own entry for the club. (Not from
     * the national links: the club list must not wait for every national game list.)
     * @return array<string, string>
     */
    private function clubLogos(): array
    {
        if ($this->logos !== null) {
            return $this->logos;
        }
        $logos = [];
        $byRef = $this->flemishByRef();
        foreach ($this->awbb->clubs() as $c) {
            if ($c['logo'] !== null && $c['league'] === 'National' && isset($byRef[$c['ref']])) {
                $logos[$byRef[$c['ref']]] = $c['logo'];
            }
        }
        return $this->logos = $logos;
    }

    // ---------- series ----------

    public function seriesList(int $seasonId): array
    {
        $awbb = $this->awbb->seriesList($seasonId);
        if (!$this->isCurrent($seasonId)) {
            return $awbb; // VBL only serves the current season
        }
        $awbb = array_values(array_filter($awbb, fn ($s) => $s['organizationId'] !== self::NATIONAL));
        return [...$awbb, ...$this->optional(fn () => $this->vbl->seriesList(), [])];
    }

    public function series(int|string $id, bool $currentOnly = false): ?array
    {
        return is_int($id) ? $this->awbb->series($id, $currentOnly) : $this->vbl->series($id);
    }

    public function seriesGames(int|string $id): array
    {
        return is_int($id) ? $this->useNational($this->awbb->seriesGames($id)) : $this->canonical($this->vbl->seriesGames($id));
    }

    /** Whether to offer standings as a team page view, using only the fixture metadata. */
    public function offersTeamStandings(int|string $id, string $seriesName): bool
    {
        return is_int($id) || VblMapper::seriesHasRanking($seriesName);
    }

    public function standings(int|string $id, ?array $games = null): array
    {
        if (is_int($id)) {
            return $this->awbb->standings($id, $games);
        }
        $games ??= $this->seriesGames($id);
        $links = $this->linksForSeries([$id]);
        $orgs = $this->vbl->orgs();
        return array_map(function (array $row) use ($links, $orgs): array {
            $side = $this->canonicalSide(['teamId' => $row['teamId'], 'team' => $row['team'], 'teamFull' => $row['team'],
                'clubId' => $row['clubId'], 'club' => '', 'logo' => null, 'jersey' => null, 'shorts' => null], $links, $orgs);
            // Form was computed on VBL ids; re-key it when the team got its AWBB id.
            return ['teamId' => $side['teamId'], 'team' => $side['team'], 'clubId' => $side['clubId'], 'logo' => $side['logo']] + $row;
        }, $this->vbl->standings($id, $this->asVbl($games, $links)));
    }

    // ---------- games ----------

    public function clubGames(int|string $id, int $seasonId): array
    {
        if (is_int($id)) {
            return $this->useNational($this->awbb->clubGames($id, $seasonId));
        }
        return $this->isCurrent($seasonId) ? $this->canonical($this->vbl->clubGames($id)) : [];
    }

    public function teamGames(int|string $id, int $seasonId): array
    {
        if (is_int($id)) {
            return $this->useNational($this->awbb->teamGames($id, $seasonId));
        }
        $games = $this->isCurrent($seasonId) ? $this->vbl->teamGames($id) : [];
        return $games ? $this->canonical($games) : [];
    }

    /** Metadata for a roster team without games, available only for VBL's current season. */
    public function listedTeam(int|string $id, int $seasonId): ?array
    {
        if (is_int($id) || !$this->isCurrent($seasonId)) {
            return null;
        }
        $team = $this->vbl->listedTeam($id);
        if ($team === null) {
            return null;
        }
        $clubId = VblMapper::clubOf($id);
        $club = $clubId === null ? null : $this->club($clubId);
        [$name, $full] = VblMapper::teamNames($team['name']);
        return [
            'id' => $id,
            'name' => $name,
            'full' => $full,
            'clubId' => $club['id'] ?? null,
            'club' => $club['name'] ?? VblMapper::clubName($team['name']),
            'logo' => $club['logo'] ?? null,
        ];
    }

    /** Adds street/zip/coordinates to each game's venue. Never fails the request. */
    public function withVenues(array $games, bool $geocode = true): array
    {
        if (array_any($games, fn ($g) => is_numeric($g['venue']['id']))) {
            $games = $this->awbb->withVenues($games);
        }
        foreach ($games as &$g) {
            if (!is_string($g['venue']['id'])) {
                continue;
            }
            try {
                $v = $this->vbl->venue($g['venue']['id'], $geocode);
            } catch (\Throwable) {
                continue;
            }
            if ($v) {
                $g['venue'] = ['street' => $v['street'], 'zip' => $v['zip'], 'lat' => $v['lat'], 'lng' => $v['lng']] + $g['venue'];
                $g['venue']['city'] = $g['venue']['city'] ?: $v['city'];
            }
        }
        return $games;
    }

    // ---------- national competitions ----------

    /**
     * Links between both sources' national games, rebuilt from cached game
     * lists every few minutes. Empty when a source cannot be reached.
     */
    private function links(): array
    {
        return $this->links ??= $this->loadLinks();
    }

    private const LAST_LINKS = 'links/national/last';
    private const NO_LINKS = ['teams' => [], 'venues' => [], 'games' => []];

    /** Provincial games can use already known venues and kits without waiting for national matches. */
    private function linksForSeries(array $ids): array
    {
        if (array_any($ids, fn ($id) => VblMapper::seriesOrganizationId($id) === self::NATIONAL)) {
            return $this->links();
        }
        return $this->links ?? $this->cache->read(self::LAST_LINKS)['value'] ?? self::NO_LINKS;
    }

    private function loadLinks(): array
    {
        try {
            $awbbSeries = array_column(array_filter($this->awbb->seriesList($this->currentSeasonId()), fn ($s) => $s['organizationId'] === self::NATIONAL), 'id');
            $vblSeries = array_column(array_filter($this->vbl->seriesList(), fn ($s) => $s['organizationId'] === self::NATIONAL), 'id');
            // Keyed by the series involved: a competition index that grows gets fresh links at once.
            $key = 'links/national/v2/' . md5(implode(',', $awbbSeries) . '|' . implode(',', $vblSeries));
            // A failing load throws, so the cache keeps serving the previous links (stale-if-error).
            return $this->cache->remember($key, 5 * 60, function () use ($awbbSeries, $vblSeries): array {
                $awbb = [];
                foreach ($awbbSeries as $id) {
                    array_push($awbb, ...$this->awbb->seriesGames($id));
                }
                $vbl = [];
                foreach ($vblSeries as $id) {
                    array_push($vbl, ...$this->vbl->seriesGames($id));
                }
                $links = NationalLinks::build($awbb, $vbl);
                $this->cache->write(self::LAST_LINKS, $links, 7 * 86400);
                return $links;
            });
        } catch (\Throwable $e) {
            error_log('bbs: national links unavailable: ' . $e->getMessage());
            // Nothing cached under this key yet (new series set): the last links built are still mostly right.
            return $this->cache->read(self::LAST_LINKS)['value'] ?? self::NO_LINKS;
        }
    }

    /** AWBB national games replaced by their VBL version, when linked. */
    private function useNational(array $games): array
    {
        $nationalSeries = [];
        foreach ($games ? $this->awbb->seriesList($this->currentSeasonId()) : [] as $s) {
            if ($s['organizationId'] === self::NATIONAL) {
                $nationalSeries[$s['id']] = true;
            }
        }
        $national = array_filter($games, fn ($g) => isset($nationalSeries[$g['seriesId']]));
        if (!$national) {
            return $games;
        }
        return $this->optional(fn () => $this->replaceNational($games, $national), $games);
    }

    private function replaceNational(array $games, array $national): array
    {
        $links = $this->links();
        $byId = [];
        foreach (array_unique(array_map(fn ($g) => $links['games'][$g['id']] ?? null, $national)) as $vblId) {
            if ($vblId !== null) {
                $byId[$vblId] = true;
            }
        }
        if (!$byId) {
            return $games;
        }
        $replacements = [];
        foreach ($this->vbl->seriesList() as $s) {
            if ($s['organizationId'] !== self::NATIONAL) {
                continue;
            }
            foreach ($this->vbl->seriesGames($s['id']) as $v) {
                if (isset($byId[$v['id']])) {
                    $replacements[$v['id']] = $v;
                }
            }
        }
        foreach ($national as $i => $g) {
            $v = $replacements[$links['games'][$g['id']] ?? ''] ?? null;
            if ($v) {
                $games[$i] = $this->canonicalGame($v, $links, $this->vbl->orgs());
            }
        }
        usort($games, fn ($a, $b) => strcmp($a['date'] . ($a['time'] ?? '99'), $b['date'] . ($b['time'] ?? '99')) ?: strcmp((string) $a['id'], (string) $b['id']));
        return $games;
    }

    /** VBL games with AWBB ids for Walloon/Brussels teams, crests, kit colours and venues. */
    private function canonical(array $games): array
    {
        if (!$games) {
            return [];
        }
        $links = $this->linksForSeries(array_unique(array_column($games, 'seriesId')));
        $orgs = $this->vbl->orgs();
        return array_map(fn ($g) => $this->canonicalGame($g, $links, $orgs), $games);
    }

    private function canonicalGame(array $g, array $links, array $orgs): array
    {
        $g['home'] = $this->canonicalSide($g['home'], $links, $orgs);
        $g['away'] = $this->canonicalSide($g['away'], $links, $orgs);
        if (is_string($g['venue']['id']) && isset($links['venues'][$g['venue']['id']])) {
            $g['venue']['id'] = $links['venues'][$g['venue']['id']];
        }
        return $g;
    }

    private function canonicalSide(array $side, array $links, array $orgs): array
    {
        $teamId = (string) $side['teamId'];
        $link = $links['teams'][$teamId] ?? null;
        $orgId = VblMapper::clubOf($teamId);
        $org = $orgId !== null ? ($orgs[$orgId] ?? null) : null;
        if ($link && !$this->vbl->isFlemishClub($org)) {
            // A Walloon or Brussels team: its pages are AWBB's.
            return array_merge($side, $link);
        }
        $flemish = $this->vbl->isFlemishClub($org);
        return array_merge($side, [
            'clubId' => $flemish ? $orgId : null,
            'club' => $org['name'] ?? $side['club'],
            'logo' => $link['logo'] ?? ($flemish ? $this->logoOf($orgId) : null) ?? $side['logo'],
            'jersey' => $link['jersey'] ?? $side['jersey'],
            'shorts' => $link['shorts'] ?? $side['shorts'],
        ]);
    }

    /** Standings are computed on VBL team ids. */
    private function asVbl(array $games, array $links): array
    {
        $back = [];
        foreach ($links['teams'] as $vblId => $side) {
            $back[$side['teamId']] = $vblId;
        }
        foreach ($games as &$g) {
            foreach (['home', 'away'] as $w) {
                $g[$w]['teamId'] = $back[$g[$w]['teamId']] ?? $g[$w]['teamId'];
            }
        }
        return $games;
    }
}
