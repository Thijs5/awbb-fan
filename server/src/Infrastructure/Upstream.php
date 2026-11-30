<?php

declare(strict_types=1);

namespace AwbbFan\Infrastructure;

/**
 * Client for the (unofficial) AWBB data API.
 *
 * awbb.be's WordPress site proxies its league backend at
 *   /wp-json/bpleagues/v1/proxy?_path=<endpoint>&<params>
 * Requests need the public `X-WP-Nonce` WordPress embeds in every page as
 * `"rest_nonce":"…"`. It is scraped once, cached, and refreshed on 401/403.
 *
 * Every call is logged and counted against a per-minute budget.
 */
final class Upstream
{
    private const USER_AGENT = 'awbb-fan/1.0 (unofficial fan app)';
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

    /** Raw bytes (club logos). @return array{0: int, 1: string, 2: string} status, body, content type */
    public function image(string $url): array
    {
        return $this->fetch($url, [], 'img', withType: true);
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
        if ($this->cache->upstreamCallsSince(60) >= $this->config->upstreamBudgetPerMinute) {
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
            throw new UpstreamError('awbb.be unreachable: ' . curl_error($ch));
        }
        return $withType ? [$status, $body, $type] : [$status, $body];
    }
}
