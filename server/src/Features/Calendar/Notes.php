<?php

declare(strict_types=1);

namespace AwbbFan\Features\Calendar;

/** Event title and notes: as much useful information as possible, per language. */
final class Notes
{
    public static function isFlagged(array $g): bool
    {
        return in_array($g['status'], ['postponed', 'cancelled', 'stopped'], true);
    }

    public static function hasScore(array $g): bool
    {
        return $g['status'] === 'played' && $g['home']['score'] !== null && $g['away']['score'] !== null;
    }

    public static function address(array $g): string
    {
        $v = $g['venue'];
        $place = trim(($v['zip'] ?? '') . ' ' . ($v['city'] ?? ''));
        return implode(', ', array_filter([$v['name'] ?? '', $v['street'] ?? '', $place], fn ($x) => $x !== ''));
    }

    public static function mapsUrl(array $g): ?string
    {
        $v = $g['venue'];
        if (($v['lat'] ?? null) !== null && ($v['lng'] ?? null) !== null) {
            return "https://www.google.com/maps/search/?api=1&query={$v['lat']},{$v['lng']}";
        }
        $q = self::address($g);
        return $q === '' ? null : 'https://www.google.com/maps/search/?api=1&query=' . rawurlencode($q);
    }

    /** Most recent played meeting of the same two teams before `$g`. */
    public static function previousMeeting(array $g, array $pool): ?array
    {
        $pair = fn ($x) => implode('-', [min($x['home']['teamId'], $x['away']['teamId']), max($x['home']['teamId'], $x['away']['teamId'])]);
        $key = $pair($g);
        $best = null;
        foreach ($pool as $x) {
            if ($x['id'] === $g['id'] || !self::hasScore($x) || $pair($x) !== $key) {
                continue;
            }
            if ($x['date'] > $g['date'] || ($x['date'] === $g['date'] && ($x['time'] ?? '') >= ($g['time'] ?? ''))) {
                continue;
            }
            if (!$best || $x['date'] > $best['date']) {
                $best = $x;
            }
        }
        return $best;
    }

    public static function summary(array $g, string $lang): string
    {
        $w = Words::for($lang);
        $home = $g['home'];
        $away = $g['away'];
        if (self::hasScore($g)) {
            $ff = $home['forfeit'] || $away['forfeit'] ? " ({$w['forfeit']})" : '';
            $text = "{$home['team']} {$home['score']}–{$away['score']} {$away['team']}$ff";
        } else {
            $text = "{$home['team']} – {$away['team']}";
        }
        if (self::isFlagged($g)) {
            $text = '[' . $w[$g['status']] . "] $text";
        }
        return "$text · {$g['seriesShort']}";
    }

    public static function description(array $g, string $lang, string $origin, ?array $series, array $standings, array $pool): string
    {
        $w = Words::for($lang);
        $lines = [];
        $lines[] = implode(' · ', array_filter([$g['series'], $series['competition'] ?? '', $series['organization'] ?? '']));
        $lines[] = implode(' · ', array_filter([
            $g['round'] ? "{$w['round']} {$g['round']}" : '',
            $g['ref'] ? "{$w['gameNo']} {$g['ref']}" : '',
        ]));
        $lines[] = '';

        if (self::hasScore($g)) {
            $ff = $g['home']['forfeit'] || $g['away']['forfeit'] ? " ({$w['forfeit']})" : '';
            $lines[] = "{$w['result']}: {$g['home']['team']} {$g['home']['score']}–{$g['away']['score']} {$g['away']['team']}$ff";
        } else {
            $lines[] = "{$w['status']}: " . (self::isFlagged($g) ? $w[$g['status']] : $w['scheduled']);
        }
        if ($prev = self::previousMeeting($g, $pool)) {
            $date = implode('/', array_reverse(explode('-', $prev['date'])));
            $lines[] = "{$w['previous']} ($date): {$prev['home']['team']} {$prev['home']['score']}–{$prev['away']['score']} {$prev['away']['team']}";
        }
        $lines[] = '';

        foreach ([[$w['home'], $g['home']], [$w['away'], $g['away']]] as [$label, $side]) {
            $line = "$label: {$side['team']}";
            if ($side['club'] !== '' && !str_starts_with($side['team'], $side['club'])) {
                $line .= " ({$side['club']})";
            }
            if ($st = $standings[$side['teamId']] ?? null) {
                $line .= " · #{$st['position']}, {$st['points']} pts";
            }
            $lines[] = $line;
            if ($kit = self::kitLine($side, $w)) {
                $lines[] = $kit;
            }
        }
        $lines[] = '';

        if (($address = self::address($g)) !== '') {
            $lines[] = "{$w['venue']}: $address";
        }
        if ($maps = self::mapsUrl($g)) {
            $lines[] = "{$w['directions']}: $maps";
        }
        $lines[] = '';
        $lines[] = "{$w['details']}: $origin/match/{$g['seriesId']}/{$g['id']}";
        $lines[] = "{$w['standing']}: $origin/series/{$g['seriesId']}";
        $lines[] = '';
        $lines[] = $w['source'];
        return (string) preg_replace("/\n{3,}/", "\n\n", implode("\n", $lines));
    }

    /** "Tenue: 🔵 Bleu (maillot) / ⚪ Blanc (short)". */
    private static function kitLine(array $side, array $w): ?string
    {
        $jersey = $side['jersey'];
        $shorts = $side['shorts'];
        if (!$jersey && !$shorts) {
            return null;
        }
        if ($jersey && $shorts && mb_strtolower($jersey) === mb_strtolower($shorts)) {
            return "   {$w['kit']}: " . KitColours::withEmoji($jersey);
        }
        $parts = array_filter([
            $jersey ? KitColours::withEmoji($jersey) . " ({$w['jersey']})" : null,
            $shorts ? KitColours::withEmoji($shorts) . " ({$w['shorts']})" : null,
        ]);
        return "   {$w['kit']}: " . implode(' / ', $parts);
    }
}
