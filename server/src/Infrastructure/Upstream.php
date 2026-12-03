<?php

declare(strict_types=1);

namespace AwbbFan\Infrastructure;

/**
 * Client for the public data sources: the (unofficial) AWBB data API, the
 * Basketbal Vlaanderen web service and the OpenStreetMap geocoder.
 *
 * AWBB:
 *
 * awbb.be's WordPress site proxies its league backend at
 *   /wp-json/bpleagues/v1/proxy?_path=<endpoint>&<params>
 * Requests need the public `X-WP-Nonce` WordPress embeds in every page as
 * `"rest_nonce":"…"`. It is scraped once, cached, and refreshed on 401/403.
 *
 * VBL: plain JSON GETs on `vblOrigin`. Geocoder: Nominatim search, used
 * sparingly (see Vbl\Queries).
 *
 * Every call is logged and counted against its source's per-minute budget.
 */
final class Upstream
{
    private const USER_AGENT = 'BBS-Belgium-Basket-Scores/1.0 (unofficial fan app)';
    private const VBL = 'vbl:';
    private const GEO = 'geo:';
    private const NONCE_PAGE = '/competitions-awbb/';

    public function __construct(
        private readonly Config $config,
        private readonly Cache $cache,
    ) {
    }

    /** @param array<string, string|int> $params */
    public function get(string $path, array $params = []): mixed
    {
        $query = http_build_query(['_path' => $path] + $params);
        $url = $this->config->awbbOrigin . '/wp-json/bpleagues/v1/proxy?' . $query;

        for ($attempt = 0; $attempt < 2; $attempt++) {
            $nonce = $this->nonce($attempt > 0);
            [$status, $body] = $this->fetch($url, ['Accept: application/json', 'X-WP-Nonce: ' . $nonce], $path);
            if (($status === 401 || $status === 403) && $attempt === 0) {
                continue;
            }
            if ($status === 404) {
                throw new UpstreamError("awbb.be has no $path", 404);
            }
            if ($status !== 200) {
                throw new UpstreamError("awbb.be answered $status for $path");
            }
            $data = json_decode($body, true);
            if ($data === null && $body !== 'null') {
                throw new UpstreamError("invalid JSON for $path");
            }
            return $data;
        }
        throw new UpstreamError('awbb.be refused the request');
    }

    /** A Basketbal Vlaanderen endpoint, e.g. `pouleByGuid` with `['pouleguid' => …]`. */
    public function vbl(string $path, array $params = []): mixed
    {
        $url = $this->config->vblOrigin . '/' . $path . ($params ? '?' . http_build_query($params, '', '&', PHP_QUERY_RFC3986) : '');
        [$status, $body] = $this->fetch($url, ['Accept: application/json'], self::VBL . $path);
        if ($status === 404) {
            throw new UpstreamError("VBL has no $path", 404);
        }
        if ($status !== 200) {
            throw new UpstreamError("VBL answered $status for $path");
        }
        $data = json_decode($body, true);
        if ($data === null && trim($body) !== 'null') {
            throw new UpstreamError("invalid JSON for $path");
        }
        return $data;
    }

    /**
     * Coordinates of a Belgian address, or null when it is not found.
     * @return array{lat: float, lng: float}|null
     */
    public function geocode(string $street, string $zip, string $city): ?array
    {
        $url = $this->config->geocoderOrigin . '/search?' . http_build_query([
            'format' => 'jsonv2', 'limit' => 1, 'countrycodes' => 'be',
            'street' => $street, 'postalcode' => $zip, 'city' => $city,
        ], '', '&', PHP_QUERY_RFC3986);
        [$status, $body] = $this->fetch($url, ['Accept: application/json'], self::GEO . 'search');
        if ($status !== 200) {
            throw new UpstreamError("geocoder answered $status");
        }
        $hit = json_decode($body, true)[0] ?? null;
        return is_array($hit) && is_numeric($hit['lat'] ?? null) && is_numeric($hit['lon'] ?? null)
            ? ['lat' => round((float) $hit['lat'], 6), 'lng' => round((float) $hit['lon'], 6)]
            : null;
    }

    /** Raw bytes (club logos). @return array{0: int, 1: string, 2: string} status, body, content type */
    public function image(string $url): array
    {
        return $this->fetch($url, [], 'img', withType: true);
    }

    /** A VBL club's logo, counted against VBL's budget. @return array{0: int, 1: string, 2: string} */
    public function vblLogo(string $clubId): array
    {
        return $this->fetch($this->config->vblLogoOrigin . '/' . rawurlencode($clubId) . '.jpg', [], self::VBL . 'logo', withType: true);
    }

    private function nonce(bool $force): string
    {
        if ($force) {
            $this->cache->forget('nonce');
        }
        return $this->cache->remember('nonce', 6 * 3600, function (): string {
            [$status, $html] = $this->fetch($this->config->awbbOrigin . self::NONCE_PAGE, ['Accept: text/html'], 'nonce');
            if ($status !== 200 || !preg_match('/"rest_nonce":"([A-Za-z0-9]+)"/', $html, $m)) {
                throw new UpstreamError('nonce not found on awbb.be');
            }
            return $m[1];
        });
    }

    /**
     * @param list<string> $headers
     * @return array{0: int, 1: string, 2?: string}
     */
    private function fetch(string $url, array $headers, string $label, bool $withType = false): array
    {
        [$used, $budget] = match (true) {
            str_starts_with($label, self::VBL) => [$this->cache->upstreamCallsSince(60, self::VBL), $this->config->vblBudgetPerMinute],
            // Nominatim allows one request per second.
            str_starts_with($label, self::GEO) => [$this->cache->upstreamCallsSince(60, self::GEO), 30],
            default => [$this->cache->upstreamCallsSince(60, self::VBL, true) - $this->cache->upstreamCallsSince(60, self::GEO), $this->config->upstreamBudgetPerMinute],
        };
        if ($used >= $budget) {
            throw new UpstreamError('upstream budget exhausted', 503);
        }
        $start = hrtime(true);
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_MAXREDIRS => 3,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_TIMEOUT => 20,
            CURLOPT_ENCODING => '',
            CURLOPT_USERAGENT => self::USER_AGENT,
            CURLOPT_HTTPHEADER => $headers,
        ]);
        $body = curl_exec($ch);
        $status = $body === false ? 0 : (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        $type = (string) curl_getinfo($ch, CURLINFO_CONTENT_TYPE);
        $ms = (int) ((hrtime(true) - $start) / 1_000_000);
        $this->cache->logUpstream($label, $status, $ms);
        if ($body === false) {
            throw new UpstreamError("$label unreachable: " . curl_error($ch));
        }
        return $withType ? [$status, $body, $type] : [$status, $body];
    }
}
