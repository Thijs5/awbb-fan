<?php

declare(strict_types=1);

use AwbbFan\Awbb\Mapper;
use AwbbFan\Awbb\Queries;
use AwbbFan\Infrastructure\Cache;
use AwbbFan\Infrastructure\Config;
use AwbbFan\Infrastructure\FixedClock;
use AwbbFan\Infrastructure\Upstream;

require_once __DIR__ . '/fixtures.php';

function tempCache(FixedClock $clock): Cache
{
    return new Cache(sys_get_temp_dir() . '/awbb-fan-test-' . bin2hex(random_bytes(6)) . '.sqlite', $clock);
}

return [
    'fresh values are served without loading' => function () {
        $cache = tempCache($clock = new FixedClock(1000));
        $calls = 0;
        $load = function () use (&$calls) { $calls++; return 'v'; };
        same('v', $cache->remember('k', 60, $load));
        same('v', $cache->remember('k', 60, $load));
        same(1, $calls);
    },
    'expired values are served stale and refreshed after the response' => function () {
        $cache = tempCache($clock = new FixedClock(1000));
        $cache->remember('k', 60, fn () => 'old');
        $clock->time += 120;
        same('old', $cache->remember('k', 60, fn () => 'new'), 'stale value first');
        Cache::runDeferred();
        same('new', $cache->remember('k', 60, fn () => 'never'));
    },
    'a failing upstream keeps the last good value' => function () {
        $cache = tempCache($clock = new FixedClock(1000));
        $cache->remember('k', 60, fn () => 'good');
        $clock->time += 120;
        $cache->remember('k', 60, fn () => throw new RuntimeException('down'));
        Cache::runDeferred();
        same('good', $cache->read('k')['value']);
    },
    'only one refresh per key while it is locked' => function () {
        $cache = tempCache($clock = new FixedClock(1000));
        $cache->remember('k', 60, fn () => 'old');
        $clock->time += 120;
        $calls = 0;
        $load = function () use (&$calls) { $calls++; return 'new'; };
        $cache->remember('k', 60, $load);
        $cache->remember('k', 60, $load); // second request before the refresh ran
        Cache::runDeferred();
        same(1, $calls);
    },
    'ttl can depend on the loaded value' => function () {
        $cache = tempCache($clock = new FixedClock(1000));
        $cache->remember('k', fn ($v) => $v * 10, fn () => 6);
        same(1060, $cache->read('k')['expires_at']);
    },
    'upstream calls are counted for the budget' => function () {
        $cache = tempCache($clock = new FixedClock(1000));
        $cache->logUpstream('game/byMyLeague', 200, 10);
        $cache->logUpstream('nonce', 200, 10);
        $clock->time += 120;
        $cache->logUpstream('game/byMyLeague', 200, 10);
        same(1, $cache->upstreamCallsSince(60));
        same(3, $cache->upstreamCallsSince(3600));
    },
    'game lists refresh often on match days, rarely otherwise' => function () {
        $clock = new FixedClock(strtotime('2026-11-28 12:00:00 Europe/Brussels'));
        $cache = tempCache($clock);
        $q = new Queries(new Upstream(new Config(), $cache), $cache, $clock);
        $g = fn (array $o) => Mapper::toGame(rawGame($o));
        same(300, $q->gamesTtl([$g(['date' => '2026-11-28', 'game_status_id' => 1])]), 'today, not played');
        same(900, $q->gamesTtl([$g(['date' => '2026-11-28'])]), 'today, played');
        same(1800, $q->gamesTtl([$g(['date' => '2026-11-27', 'game_status_id' => 1])]), 'yesterday, no result yet');
        same(3600, $q->gamesTtl([$g(['date' => '2026-12-01', 'game_status_id' => 1])]), 'this week');
        same(21600, $q->gamesTtl([$g(['date' => '2027-01-20', 'game_status_id' => 1]), $g(['date' => '2026-10-01'])]), 'nothing soon');
    },
];
