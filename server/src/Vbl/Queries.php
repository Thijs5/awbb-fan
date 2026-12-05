<?php

declare(strict_types=1);

namespace AwbbFan\Vbl;

use AwbbFan\Infrastructure\Cache;
use AwbbFan\Infrastructure\Upstream;
use AwbbFan\Infrastructure\UpstreamError;

/**
 * Cached Basketbal Vlaanderen queries (mapping lives in Mapper). See ADR 0011.
 *
 * VBL has no list of competitions: the index is built from every club's
 * detail. Club details are cached for days and missing ones are fetched in
 * small batches after the response, so no request waits for the whole crawl.
 *
 * Cache times: game lists and standings like AWBB's (see Awbb\Queries);
 * clubs 24 h, club details 3 days, coordinates 180 days.
 */
final class Queries
{
    private const HOUR = 3600;
    private const DAY = 86400;
    private const CRAWL_BATCH = 25;
    private const INDEX = 'vbl/index/v4';
    private const GEOCODES_PER_REQUEST = 2;

    private int $geocoded = 0;
    /** Per request: the cached index and club list are large and read for every game. */
    private ?array $index = null;
    private ?array $orgs = null;
    private array $details = [];

    /** @param \Closure(array): int $gamesTtl cache time of a game list */
    public function __construct(
        private readonly Upstream $upstream,
        private readonly Cache $cache,
        private readonly \Closure $gamesTtl,
    ) {
    }

    /** Every VBL organisation, including AWBB clubs that play national competitions. */
    public function orgs(): array
    {
        return $this->orgs ??= $this->cache->remember('vbl/orgs', self::DAY, function (): array {
            $orgs = [];
            foreach (array_map(Mapper::toOrg(...), array_filter((array) $this->upstream->vbl('OrgList', ['p' => 1]), 'is_array')) as $o) {
                $orgs[$o['id']] = $o;
            }
            return $orgs;
        });
    }

    public function org(string $id): ?array
    {
        return $this->orgs()[$id] ?? null;
    }

    /** Flemish clubs; AWBB clubs and federation entries are left to AWBB. */
    public function isFlemishClub(?array $org): bool
    {
        return $org !== null && $org['region'] !== '' && $org['region'] !== 'AWBB';
    }

    private static function detailKey(string $orgId): string
    {
        return "vbl/org/v1/$orgId";
    }

    public function orgDetail(string $id): array
    {
        return $this->details[$id] ??= $this->cache->remember(self::detailKey($id), 3 * self::DAY, fn () => Mapper::toOrgDetail($this->upstream->vbl('OrgDetailByGuid', ['issguid' => $id])));
    }

    /**
     * Series and venues of every club, as far as their details are cached.
     * @return array{complete: bool, refreshing: bool, series: array<string, array>, venues: array<string, array>}
     */
    public function index(): array
    {
        return $this->index ??= $this->cache->remember(self::INDEX, fn (array $v) => $v['complete'] && !$v['refreshing'] ? self::DAY : ($v['complete'] ? 120 : 30), function (): array {
            $series = [];
            $venues = [];
            $missing = [];
            $expired = [];
            foreach ($this->orgs() as $id => $org) {
                $hit = $this->cache->read(self::detailKey($id));
                if (!$hit) {
                    $missing[] = $id;
                    continue;
                }
                if ($hit['expires_at'] < time()) {
                    $expired[] = $id;
                }
                foreach ($hit['value']['teams'] as $team) {
                    foreach ($team['series'] as $s) {
                        // Category of the series' teams: the first Flemish one wins (AWBB teams play national series only).
                        if (!isset($series[$s['id']]) || ($series[$s['id']]['category'] === '' && $this->isFlemishClub($org))) {
                            $series[$s['id']] = ['name' => $s['name'], 'category' => $this->isFlemishClub($org) ? $team['category'] : ''];
                        }
                    }
                }
                $venues += $hit['value']['venues'];
            }
            if ($missing || $expired) {
                Cache::defer(fn () => $this->crawl(array_slice([...$missing, ...$expired], 0, self::CRAWL_BATCH)));
            }
            $mapped = [];
            foreach ($series as $id => $s) {
                $mapped[$id] = Mapper::toSeries($id, $s['name'], $s['category']);
            }
            return ['complete' => !$missing, 'refreshing' => (bool) $expired, 'series' => $mapped, 'venues' => $venues];
        });
    }

    /** @param list<string> $ids */
    private function crawl(array $ids): void
    {
        foreach ($ids as $id) {
            try {
                $this->orgDetail($id);
            } catch (UpstreamError) {
                break; // budget or upstream trouble: the next index rebuild continues
            }
        }
        $this->cache->forget(self::INDEX); // the next request sees the new details
    }

    /** A team on a known club's roster, including teams that have no fixtures yet. */
    public function listedTeam(string $teamId): ?array
    {
        $club = Mapper::clubOf($teamId);
        if ($club === null || $this->org($club) === null) {
            return null;
        }
        return array_find($this->orgDetail($club)['teams'], fn ($team) => $team['id'] === $teamId);
    }

    public function seriesList(): array
    {
        return array_values($this->index()['series']);
    }

    public function series(string $id): ?array
    {
        $index = $this->index();
        if (isset($index['series'][$id])) {
            return $index['series'][$id];
        }
        if ($index['complete'] || !preg_match('/^BVBL\d{8}[0-9A-Za-z_]+$/', $id)) {
            return null;
        }
        // Not crawled yet: the standings call also names the series (negative results cached too).
        $name = $this->cache->remember("vbl/poule-name/$id", self::DAY, function () use ($id): string {
            $raw = $this->upstream->vbl('pouleByGuid', ['pouleguid' => Mapper::guid($id)]);
            return is_array($raw) && isset($raw[0]['naam']) ? (string) $raw[0]['naam'] : '';
        });
        return $name === '' ? null : Mapper::toSeries($id, trim($name));
    }

    public function seriesGames(string $id): array
    {
        return $this->games("vbl/games/v2/poule/$id", 'pouleMatchesByGuid', ['issguid' => Mapper::guid($id)]);
    }

    public function clubGames(string $id): array
    {
        return $this->games("vbl/games/v2/org/$id", 'OrgMatchesByGuid', ['issguid' => $id]);
    }

    public function teamGames(string $id): array
    {
        $club = Mapper::clubOf($id);
        if ($club === null || $this->org($club) === null) {
            return [];
        }

        // VBL's roster can omit teams whose matches are still in the club programme.
        // Reuse that programme across siblings and only send roster-verified ids to the team endpoint.
        try {
            $games = array_values(array_filter($this->clubGames($club),
                fn ($g) => $g['home']['teamId'] === $id || $g['away']['teamId'] === $id));
            if ($games) {
                return $games;
            }
        } catch (UpstreamError $e) {
            $clubScheduleError = $e;
        }
        if ($this->listedTeam($id) === null) {
            if (isset($clubScheduleError)) {
                throw $clubScheduleError;
            }
            return [];
        }

        return $this->games("vbl/games/v2/team/$id", 'TeamMatchesByGuid', ['teamguid' => Mapper::guid($id)]);
    }

    private function games(string $key, string $path, array $params): array
    {
        return $this->cache->remember(
            $key,
            fn (array $games) => $games ? ($this->gamesTtl)($games) : 12 * self::HOUR,
            fn () => Mapper::toGames($this->upstream->vbl($path, $params)),
        );
    }

    /** Standings refresh as often as the series' games do; form comes from the games. */
    public function standings(string $id, array $games): array
    {
        $ttl = $games ? ($this->gamesTtl)($games) : 6 * self::HOUR;
        $rows = $this->cache->remember("vbl/ranking/v2/$id", max($ttl, 5 * 60), fn () => Mapper::toStandings($this->upstream->vbl('pouleByGuid', ['pouleguid' => Mapper::guid($id)])));
        $form = Mapper::formFromGames($games);
        return array_map(fn ($r) => ['form' => $form[$r['teamId']] ?? []] + $r, $rows);
    }

    /** Address and, once geocoded, coordinates of a VBL venue. */
    public function venue(string $id, bool $geocode = true): ?array
    {
        $venue = $this->index()['venues'][$id] ?? null;
        if ($venue === null) {
            return null;
        }
        $key = "geo/v1/$id";
        $hit = $this->cache->read($key);
        if ($geocode && !$hit && $venue['street'] !== '' && $this->geocoded < self::GEOCODES_PER_REQUEST) {
            $this->geocoded++;
            try {
                $this->cache->remember($key, fn ($c) => $c ? 180 * self::DAY : 30 * self::DAY, fn () => $this->upstream->geocode($venue['street'], $venue['zip'], $venue['city']) ?? []);
                $hit = $this->cache->read($key);
            } catch (UpstreamError) {
                // shown without a map until a later request geocodes it
            }
        }
        $coords = $hit['value'] ?? [];
        return $venue + ['lat' => $coords['lat'] ?? null, 'lng' => $coords['lng'] ?? null];
    }
}
