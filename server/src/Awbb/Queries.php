<?php

declare(strict_types=1);

namespace AwbbFan\Awbb;

use AwbbFan\Http\Request;
use AwbbFan\Infrastructure\Cache;
use AwbbFan\Infrastructure\Clock;
use AwbbFan\Infrastructure\Upstream;
use AwbbFan\Infrastructure\UpstreamError;

/**
 * Cached AWBB queries, shared by the feature slices (mapping lives in Mapper).
 *
 * Cache times are chosen to keep calls to awbb.be low:
 * - game lists: 5 min while a game of the list is being played today,
 *   up to 6 h when nothing is coming up;
 * - standings: follow their series' games;
 * - clubs, series lists: 24 h; venues, seasons, organisations: 7 days.
 */
final class Queries
{
    private const HOUR = 3600;
    private const DAY = 86400;

    public function __construct(
        private readonly Upstream $upstream,
        private readonly Cache $cache,
        private readonly Clock $clock = new Clock(),
    ) {
    }

    // ---------- cache policy ----------

    /** How long a list of games may be cached, based on what is in it. */
    public function gamesTtl(array $games): int
    {
        $today = $this->clock->belgianToday();
        $soon = date('Y-m-d', strtotime($today . ' +7 days'));
        $recent = date('Y-m-d', strtotime($today . ' -2 days'));
        $ttl = 6 * self::HOUR;
        foreach ($games as $g) {
            if ($g['date'] === $today && $g['status'] !== 'played') {
                return 5 * 60; // being played today: results come in soon
            }
            if ($g['date'] >= $recent && $g['date'] < $today && $g['status'] === 'scheduled') {
                $ttl = min($ttl, 30 * 60); // result not entered yet
            } elseif ($g['date'] === $today) {
                $ttl = min($ttl, 15 * 60);
            } elseif ($g['date'] > $today && $g['date'] <= $soon) {
                $ttl = min($ttl, self::HOUR); // time/venue changes before the game
            }
        }
        return $ttl;
    }

    // ---------- data ----------

    public function seasons(): array
    {
        return $this->cache->remember('seasons', 7 * self::DAY, function (): array {
            $list = array_map(fn ($s) => [
                'id' => (int) $s['id'],
                'name' => Mapper::str($s['name'] ?? null),
                'start' => Mapper::str($s['start_date'] ?? null),
                'end' => Mapper::str($s['end_date'] ?? null),
                'current' => false,
            ], Mapper::elements($this->upstream->get('season/byMyLeague')));
            usort($list, fn ($a, $b) => strcmp($b['start'], $a['start']));
            $today = $this->clock->belgianToday();
            $current = null;
            foreach ($list as $i => $s) {
                if ($s['start'] <= $today && $today <= $s['end']) {
                    $current = $i;
                    break;
                }
            }
            if ($list) {
                $list[$current ?? 0]['current'] = true;
            }
            return $list;
        });
    }

    public function currentSeasonId(): int
    {
        foreach ($this->seasons() as $s) {
            if ($s['current']) {
                return $s['id'];
            }
        }
        throw new UpstreamError('no seasons available');
    }

    /** `?season=<id>` when given and valid, else the current season. */
    public function seasonFrom(Request $request): int
    {
        $s = $request->query('season');
        return $s !== null && preg_match('/^\d{1,9}$/', $s) ? (int) $s : $this->currentSeasonId();
    }

    public function organizations(): array
    {
        return $this->cache->remember('organizations', 7 * self::DAY, fn () => array_map(fn ($o) => [
            'id' => (int) $o['id'],
            'name' => Mapper::str($o['name'] ?? null),
            'shortName' => Mapper::str($o['short_name'] ?? null) ?: Mapper::str($o['name'] ?? null),
        ], Mapper::elements($this->upstream->get('organization/byMyLeague'))));
    }

    public function clubs(): array
    {
        return $this->cache->remember('clubs', self::DAY, function (): array {
            $clubs = array_map(fn ($c) => [
                'id' => (int) $c['id'],
                'ref' => Mapper::num($c['reference'] ?? null),
                'name' => Mapper::str($c['name'] ?? null),
                'city' => Mapper::tidyPlace(Mapper::str($c['city'] ?? null)),
                'province' => Mapper::str($c['province'] ?? null),
                'logo' => Mapper::logoPath($c['logo_img_url'] ?? null),
            ], Mapper::elements($this->upstream->get('club/byMyLeague', ['club_status_id' => 1])));
            $collator = class_exists(\Collator::class) ? new \Collator('fr_BE') : null;
            usort($clubs, fn ($a, $b) => $collator ? $collator->compare($a['name'], $b['name']) : strcasecmp($a['name'], $b['name']));
            return $clubs;
        });
    }

    public function club(int $id): ?array
    {
        foreach ($this->clubs() as $c) {
            if ($c['id'] === $id) {
                return $c;
            }
        }
        return null;
    }

    public function seriesList(int $seasonId): array
    {
        return $this->cache->remember("series/$seasonId", self::DAY, fn () => array_map(
            Mapper::toSeries(...),
            Mapper::elements($this->upstream->get('serie/byMyLeague', ['season_id' => $seasonId])),
        ));
    }

    /** Series metadata, from the (cached) list of the current season when possible. */
    public function series(int $id): ?array
    {
        foreach ($this->seriesList($this->currentSeasonId()) as $s) {
            if ($s['id'] === $id) {
                return $s;
            }
        }
        // Older season or new series: ask for it directly (negative results cached too).
        $found = $this->cache->remember("serie/$id", self::DAY, function () use ($id): array {
            try {
                $data = $this->upstream->get("serie/$id");
            } catch (UpstreamError $e) {
                if ($e->status === 404) {
                    return ['missing' => true];
                }
                throw $e;
            }
            return isset($data['data']['id']) ? Mapper::toSeries($data['data']) : ['missing' => true];
        });
        return isset($found['missing']) ? null : $found;
    }

    public function clubGames(int $clubId, int $seasonId): array
    {
        return $this->games("games/club/$clubId/$seasonId", ['club_id' => $clubId, 'season_id' => $seasonId]);
    }

    public function teamGames(int $teamId, int $seasonId): array
    {
        return $this->games("games/team/$teamId/$seasonId", ['team_id' => $teamId, 'season_id' => $seasonId]);
    }

    public function seriesGames(int $seriesId): array
    {
        return $this->games("games/serie/$seriesId", ['serie_id' => $seriesId]);
    }

    private function games(string $key, array $params): array
    {
        return $this->cache->remember(
            $key,
            // Empty lists (unknown team, …) are cached long: they rarely become non-empty.
            fn (array $games) => $games ? $this->gamesTtl($games) : 12 * self::HOUR,
            fn () => Mapper::toGames(Mapper::elements($this->upstream->get('game/byMyLeague', $params))),
        );
    }

    /** Standings refresh as often as the series' games do. */
    public function standings(int $seriesId, array $seriesGames): array
    {
        $ttl = $seriesGames ? $this->gamesTtl($seriesGames) : 6 * self::HOUR;
        return $this->cache->remember("ranking/$seriesId", max($ttl, 5 * 60), function () use ($seriesId): array {
            $rows = [];
            foreach (Mapper::elements($this->upstream->get('ranking/byMyLeague', ['serie_id' => $seriesId])) as $i => $r) {
                $rows[] = [
                    'position' => (int) (Mapper::num($r['position'] ?? null) ?? $i + 1),
                    'teamId' => (int) ($r['team_id'] ?? 0),
                    'team' => Mapper::str($r['team_short_name'] ?? null) ?: Mapper::str($r['team_name'] ?? null),
                    'clubId' => Mapper::num($r['club_id'] ?? null),
                    'logo' => Mapper::logoPath($r['club_logo_img_url'] ?? null),
                    'played' => (int) ($r['played'] ?? 0),
                    'wins' => (int) ($r['wins'] ?? 0),
                    'losses' => (int) ($r['losses'] ?? 0),
                    'draws' => (int) ($r['draws'] ?? 0),
                    'forfeits' => (int) ($r['forfeits'] ?? 0),
                    'pointsFor' => (int) ($r['score_for'] ?? 0),
                    'pointsAgainst' => (int) ($r['score_against'] ?? 0),
                    'points' => (int) ($r['points'] ?? 0),
                    'form' => Mapper::parseForm($r['result_sequence'] ?? null),
                ];
            }
            usort($rows, fn ($a, $b) => $a['position'] <=> $b['position']);
            return $rows;
        });
    }

    /** All venues keyed by id (one upstream call, ~190 kB), for addresses. */
    public function venues(): array
    {
        return $this->cache->remember('venues', 7 * self::DAY, function (): array {
            $out = [];
            foreach (Mapper::elements($this->upstream->get('venue/byMyLeague')) as $v) {
                $out[(string) $v['id']] = [
                    'name' => Mapper::str($v['name'] ?? null),
                    'street' => Mapper::str($v['street'] ?? null),
                    'zip' => Mapper::str($v['zip'] ?? null),
                    'city' => Mapper::str($v['city'] ?? null),
                    'lat' => Mapper::num($v['lat'] ?? null),
                    'lng' => Mapper::num($v['lng'] ?? null),
                ];
            }
            return $out;
        });
    }

    /** Adds street/zip/coordinates to each game's venue. Never fails the request. */
    public function withVenues(array $games): array
    {
        try {
            $venues = $this->venues();
        } catch (\Throwable) {
            return $games;
        }
        foreach ($games as &$g) {
            $v = $g['venue']['id'] !== null ? ($venues[(string) $g['venue']['id']] ?? null) : null;
            if ($v) {
                $g['venue'] += ['street' => $v['street'], 'zip' => $v['zip'], 'lat' => $v['lat'], 'lng' => $v['lng']];
                if ($g['venue']['city'] === '') {
                    $g['venue']['city'] = $v['city'];
                }
            }
        }
        return $games;
    }
}
