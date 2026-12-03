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
        public readonly string $vblOrigin = 'https://vblcb.wisseq.eu/VBLCB_WebService/data',
        public readonly int $vblBudgetPerMinute = 120,
        public readonly string $geocoderOrigin = 'https://nominatim.openstreetmap.org',
        public readonly string $vblLogoOrigin = 'https://vblapi1.wisseq.eu/vbldataOrgLogo',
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
            vblOrigin: rtrim((string) $get('vblOrigin', 'VBL_ORIGIN', $defaults->vblOrigin), '/'),
            vblBudgetPerMinute: (int) $get('vblBudgetPerMinute', 'VBL_BUDGET', $defaults->vblBudgetPerMinute),
            geocoderOrigin: rtrim((string) $get('geocoderOrigin', 'GEOCODER_ORIGIN', $defaults->geocoderOrigin), '/'),
            vblLogoOrigin: rtrim((string) $get('vblLogoOrigin', 'VBL_LOGO_ORIGIN', $defaults->vblLogoOrigin), '/'),
        );
    }
}
