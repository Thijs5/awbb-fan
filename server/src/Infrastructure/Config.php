<?php

declare(strict_types=1);

namespace AwbbFan\Infrastructure;

/**
 * Settings from environment variables, optionally overridden by
 * server/config.php (for hosts without environment variables).
 */
final class Config
{
    public function __construct(
        public readonly string $awbbOrigin = 'https://www.awbb.be',
        public readonly string $imgOrigin = 'https://gestion.awbb.be/lms_league_ws/public/img',
        public readonly string $dataDir = __DIR__ . '/../../data', // server/data
        public readonly int $upstreamBudgetPerMinute = 60,
    ) {
    }

    public static function load(): self
    {
        $file = __DIR__ . '/../../config.php';
        $local = is_file($file) ? (array) require $file : [];
        $get = fn (string $key, string $env, $default) => $local[$key] ?? (getenv($env) !== false && getenv($env) !== '' ? getenv($env) : $default);
        $defaults = new self();
        return new self(
            awbbOrigin: rtrim((string) $get('awbbOrigin', 'AWBB_ORIGIN', $defaults->awbbOrigin), '/'),
            imgOrigin: rtrim((string) $get('imgOrigin', 'AWBB_IMG_ORIGIN', $defaults->imgOrigin), '/'),
            dataDir: (string) $get('dataDir', 'DATA_DIR', $defaults->dataDir),
            upstreamBudgetPerMinute: (int) $get('upstreamBudgetPerMinute', 'UPSTREAM_BUDGET', $defaults->upstreamBudgetPerMinute),
        );
    }
}
