<?php

declare(strict_types=1);

namespace AwbbFan\Features\Logos;

use AwbbFan\Http\Response;
use AwbbFan\Infrastructure\Cache;

/**
 * Club logos from either source. Upstream logos can be several MB; they are
 * resized to 96 px WebP once and kept in the cache for 30 days (misses for 1 day).
 */
final class LogoImages
{
    private const SIZE = 96;

    public function __construct(private readonly Cache $cache)
    {
    }

    /** @param callable(): array{0: int, 1: string, 2?: string} $fetch status, body, content type */
    public function respond(string $key, callable $fetch): Response
    {
        $logo = $this->cache->remember(
            $key,
            fn (array $v) => $v['type'] ? 30 * 86400 : 86400,
            function () use ($fetch): array {
                [$status, $body, $type] = $fetch() + [2 => ''];
                if ($status !== 200 || !str_starts_with($type, 'image/')) {
                    return ['type' => null, 'body' => ''];
                }
                return $this->resize($body) ?? ['type' => $type, 'body' => $body];
            },
        );
        if (!$logo['type']) {
            return Response::text('Not found', 404);
        }
        return new Response(200, $logo['body'], [
            'Content-Type' => $logo['type'],
            'Cache-Control' => 'public, max-age=604800',
            'Content-Security-Policy' => "default-src 'none'; style-src 'unsafe-inline'",
        ]);
    }

    /** @return array{type: string, body: string}|null null when GD cannot handle it */
    private function resize(string $bytes): ?array
    {
        if (!function_exists('imagecreatefromstring') || !function_exists('imagewebp')) {
            return null;
        }
        $src = @imagecreatefromstring($bytes);
        if (!$src) {
            return null;
        }
        [$w, $h] = [imagesx($src), imagesy($src)];
        $scale = min(self::SIZE / $w, self::SIZE / $h, 1);
        [$nw, $nh] = [max(1, (int) round($w * $scale)), max(1, (int) round($h * $scale))];
        $dst = imagecreatetruecolor(self::SIZE, self::SIZE);
        imagealphablending($dst, false);
        imagesavealpha($dst, true);
        imagefill($dst, 0, 0, imagecolorallocatealpha($dst, 0, 0, 0, 127));
        imagecopyresampled($dst, $src, intdiv(self::SIZE - $nw, 2), intdiv(self::SIZE - $nh, 2), 0, 0, $nw, $nh, $w, $h);
        ob_start();
        imagewebp($dst, null, 82);
        return ['type' => 'image/webp', 'body' => (string) ob_get_clean()];
    }
}
