<?php

declare(strict_types=1);

namespace AwbbFan\Features\Share;

use GdImage;

/** Raster version of the app's light theme card, with content inside a square crop. */
final class PreviewImage
{
    public const WIDTH = 1200;
    public const HEIGHT = 630;

    // Match the light palette in src/tokens.css.
    private const BG = 0xf5f5f5;
    private const SURFACE = 0xffffff;
    private const INK = 0x17181b;
    private const MUTED = 0x676a70;
    private const LINE = 0xdedfe1;
    private const ACCENT = 0xb04417;
    private const ACCENT_SOFT = 0xfbeadf;
    private const BODY = __DIR__ . '/fonts/Barlow-SemiBold.ttf';
    private const DISPLAY = __DIR__ . '/fonts/BarlowCondensed-Bold.ttf';
    private const LEFT = 318;
    private const RIGHT = 882;

    public function __construct(private readonly string $webRoot)
    {
    }

    public function available(): bool
    {
        return function_exists('imagettftext') && function_exists('imagejpeg')
            && is_readable(self::BODY) && is_readable(self::DISPLAY);
    }

    public function render(array $card): string
    {
        $image = imagecreatetruecolor(self::WIDTH, self::HEIGHT);
        imagefill($image, 0, 0, self::BG);
        $this->roundRect($image, 155, 43, 1045, 587, 30, self::LINE);
        $this->roundRect($image, 157, 45, 1043, 585, 28, self::SURFACE);

        $heading = $card['heading'] ?? 'BBS · Belgium Basket Scores';
        $this->text($image, $heading, self::LEFT, 125, 29, self::ACCENT, self::RIGHT - self::LEFT);
        imageline($image, self::LEFT, 157, self::RIGHT, 157, self::LINE);
        if (!empty($card['rows'])) {
            $this->rows($image, $card);
        } else {
            $this->entity($image, $card);
        }

        ob_start();
        imagejpeg($image, null, 86);
        return (string) ob_get_clean();
    }

    private function rows(GdImage $image, array $card): void
    {
        $date = $card['date'] ?? '';
        if ($date !== '') {
            $this->text($image, $date, self::LEFT, 211, 27, self::MUTED, self::RIGHT - self::LEFT);
        } else {
            $this->text($image, $card['title'], self::LEFT, 216, 39, self::INK, self::RIGHT - self::LEFT, self::DISPLAY);
        }
        foreach ($card['rows'] as $i => $row) {
            $top = 238 + $i * 148;
            if ($i > 0) {
                imageline($image, self::LEFT, $top, self::RIGHT, $top, self::LINE);
            }
            $x = self::LEFT;
            if (isset($row['clubId']) || isset($row['role'])) {
                $this->crest($image, $row['clubId'] ?? null, $x, $top + 36);
                $x += 100;
            }
            $score = $row['score'] ?? null;
            $subtitle = $row['role'] ?? $row['subtitle'] ?? '';
            $width = self::RIGHT - $x - ($score === null ? 0 : 104);
            if (isset($row['role'])) {
                $this->text($image, $subtitle, $x, $top + 51, 22, self::MUTED, $width);
                $this->text($image, $row['name'], $x, $top + 103, 36, self::INK, $width);
            } else {
                $this->text($image, $row['name'], $x, $top + 63, 37, self::INK, $width, self::DISPLAY);
                $this->text($image, $subtitle, $x, $top + 106, 23, self::MUTED, $width);
            }
            if ($score !== null) {
                $text = (string) $score;
                $x = self::RIGHT - $this->width($text, 45, self::DISPLAY) - 1;
                $this->text($image, $text, $x, $top + 103, 45, $row['winner'] ? self::INK : self::MUTED, 103, self::DISPLAY);
            }
        }
    }

    private function entity(GdImage $image, array $card): void
    {
        $x = self::LEFT;
        if (isset($card['clubId'])) {
            $this->crest($image, $card['clubId'], $x, 273);
            $x += 100;
        }
        $width = self::RIGHT - $x;
        $this->text($image, $card['artTitle'] ?? $card['title'], $x, 325, 49, self::INK, $width, self::DISPLAY);
        $this->text($image, $card['context'] ?? '', $x, 376, 25, self::MUTED, $width);
        if (!empty($card['chip'])) {
            $chipWidth = min($width, 32 + $this->width($card['chip'], 22, self::BODY));
            $this->roundRect($image, $x, 402, $x + $chipWidth, 455, 25, self::ACCENT_SOFT);
            $this->text($image, $card['chip'], $x + 16, 437, 22, self::ACCENT, $chipWidth - 32);
        }
    }

    /** @param int|string|null $id prebuilt crests exist for AWBB club ids only */
    private function crest(GdImage $image, int|string|null $id, int $x, int $y): void
    {
        $file = "$this->webRoot/logos/$id.webp";
        $logo = is_int($id) && function_exists('imagecreatefromwebp') && is_file($file) ? @imagecreatefromwebp($file) : false;
        if ($logo === false) {
            // The public logo set is intentionally the only source used by the renderer.
            imagefilledellipse($image, $x + 36, $y + 36, 68, 68, self::ACCENT_SOFT);
            imageellipse($image, $x + 36, $y + 36, 33, 33, self::ACCENT);
            imageline($image, $x + 20, $y + 36, $x + 52, $y + 36, self::ACCENT);
            imageline($image, $x + 36, $y + 20, $x + 36, $y + 52, self::ACCENT);
            return;
        }
        $scale = 72 / max(imagesx($logo), imagesy($logo));
        $w = max(1, (int) round(imagesx($logo) * $scale));
        $h = max(1, (int) round(imagesy($logo) * $scale));
        imagecopyresampled($image, $logo, $x + intdiv(72 - $w, 2), $y + intdiv(72 - $h, 2), 0, 0, $w, $h, imagesx($logo), imagesy($logo));
    }

    private function width(string $value, float $size, string $font): int
    {
        [$left, , $right] = imagettfbbox($size, 0, $font, $value);
        return $right - min(0, $left);
    }

    private function text(GdImage $image, string $value, int $x, int $baseline, int $size, int $colour, int $width, string $font = self::BODY): void
    {
        if ($value === '') {
            return;
        }
        // Keep long names whole, including longer compound names and accented characters.
        $measured = $this->width($value, $size, $font);
        $fit = $measured > $width ? max(1, $size * ($width - 3) / $measured) : $size;
        imagettftext($image, $fit, 0, $x, $baseline, $colour, $font, $value);
    }

    private function roundRect(GdImage $image, int $left, int $top, int $right, int $bottom, int $radius, int $colour): void
    {
        $radius = min($radius, intdiv($right - $left, 2), intdiv($bottom - $top, 2));
        imagefilledrectangle($image, $left + $radius, $top, $right - $radius, $bottom, $colour);
        imagefilledrectangle($image, $left, $top + $radius, $right, $bottom - $radius, $colour);
        foreach ([$left + $radius, $right - $radius] as $x) {
            foreach ([$top + $radius, $bottom - $radius] as $y) {
                imagefilledellipse($image, $x, $y, 2 * $radius, 2 * $radius, $colour);
            }
        }
    }
}
