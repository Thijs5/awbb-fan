<?php

declare(strict_types=1);

namespace AwbbFan\Awbb;

/**
 * Maps raw AWBB records to the public shapes in shared/types.ts.
 *
 * Only fields that are safe to show are copied: upstream data also carries
 * score-entry PINs, bank details, phone numbers and e-mail addresses.
 */
final class Mapper
{

    public static function str(mixed $v): string
    {
        return is_string($v) ? trim($v) : ($v === null ? '' : trim((string) $v));
    }

    public static function num(mixed $v): int|float|null
    {
        if ($v === null || $v === '') {
            return null;
        }
        return is_numeric($v) ? $v + 0 : null;
    }

    /** Words that stay lowercase inside place names ("Péronnes-lez-Binche"). */
    private const PLACE_CONNECTORS = ['lez', 'les', 'lès', 'sur', 'sous', 'en', 'de', 'des', 'du', 'la', 'le', 'aux', 'au', 'et', 'op', 'aan', 'ter', 'ten', 'bij'];

    /** "Bruxelles (forest)" → "Bruxelles (Forest)", "Orp-jauche" → "Orp-Jauche". */
    public static function tidyPlace(string $s): string
    {
        return (string) preg_replace_callback(
            "/(^|[\\s(-])(\\p{Ll}[\\p{L}']*)/u",
            fn ($m) => $m[1] . ($m[1] !== '' && in_array($m[2], self::PLACE_CONNECTORS, true) ? $m[2] : mb_strtoupper(mb_substr($m[2], 0, 1)) . mb_substr($m[2], 1)),
            $s,
        );
    }

    /**
     * The league a club plays in: its provincial committee (which is not always
     * the province of its address — Orp-Jauche is in Brabant wallon but plays in
     * Liège), else "National", else the address province.
     */
    public static function clubLeague(array $c): string
    {
        $names = array_map(fn ($o) => self::str($o['short_name'] ?? $o['name'] ?? null), $c['organizations_array'] ?? []);
        $names = array_values(array_filter($names, fn ($n) => $n !== '' && $n !== 'AWBB'));
        $provincial = array_values(array_filter($names, fn ($n) => $n !== 'National'));
        return $provincial[0] ?? $names[0] ?? self::str($c['province'] ?? null);
    }

    public static function toClub(array $c): array
    {
        return [
            'id' => (int) $c['id'],
            'ref' => self::num($c['reference'] ?? null),
            'name' => self::str($c['name'] ?? null),
            'city' => self::tidyPlace(self::str($c['city'] ?? null)),
            'province' => self::str($c['province'] ?? null),
            'league' => self::clubLeague($c),
            'logo' => self::logoPath($c['logo_img_url'] ?? null),
        ];
    }

    public static function logoPath(mixed $path): ?string
    {
        $p = ltrim(self::str($path), '/');
        return preg_match('#^uploads\d*/#', $p) ? '/img/' . $p : null;
    }

    private static function gameStatus(array $g): ?string
    {
        return match ((int) ($g['game_status_id'] ?? 0)) {
            2 => 'played',
            3 => 'stopped',
            4 => 'cancelled',
            6 => 'postponed',
            1 => ((int) ($g['date_status_id'] ?? 0)) > 0 ? 'postponed' : 'scheduled',
            default => null, // 5 = trash, 9 = BYE
        };
    }

    private static function side(array $g, string $w, bool $played): array
    {
        return [
            'teamId' => (int) ($g["{$w}_team_id"] ?? 0),
            'team' => self::str($g["{$w}_team_short_name"] ?? null) ?: self::str($g["{$w}_team_name"] ?? null),
            'teamFull' => self::str($g["{$w}_team_name"] ?? null),
            'clubId' => self::num($g["{$w}_club_id"] ?? null),
            'club' => self::str($g["{$w}_club_name"] ?? null),
            'logo' => self::logoPath($g["{$w}_club_logo_img_url"] ?? null),
            'score' => $played ? self::num($g["{$w}_score"] ?? null) : null,
            'forfeit' => ((int) ($g["{$w}_forfeit_status_id"] ?? 0)) > 0,
            'jersey' => self::str($g["{$w}_team_jersey_color"] ?? null) ?: null,
            'shorts' => self::str($g["{$w}_team_short_color"] ?? null) ?: null,
        ];
    }

    public static function toGame(array $g): ?array
    {
        $status = self::gameStatus($g);
        if (!$status || empty($g['date'])) {
            return null;
        }
        $played = $status === 'played';
        return [
            'id' => (int) $g['id'],
            'ref' => self::str($g['reference'] ?? null),
            'date' => substr(self::str($g['date']), 0, 10),
            'time' => !empty($g['time']) ? substr(self::str($g['time']), 0, 5) : null,
            'status' => $status,
            'seriesId' => (int) ($g['serie_id'] ?? 0),
            'series' => self::str($g['serie_name'] ?? null),
            'seriesShort' => self::str($g['serie_short_name'] ?? null) ?: self::str($g['serie_name'] ?? null),
            'round' => !empty($g['round']) ? self::str($g['round']) : null,
            'week' => self::num($g['week'] ?? null),
            'home' => self::side($g, 'home', $played),
            'away' => self::side($g, 'away', $played),
            'venue' => [
                'id' => self::num($g['venue_id'] ?? null),
                'name' => self::str($g['venue_name'] ?? null),
                'city' => self::str($g['venue_city'] ?? null),
            ],
        ];
    }

    /** @param list<array> $raw @return list<array> */
    public static function toGames(array $raw): array
    {
        $games = array_values(array_filter(array_map(self::toGame(...), $raw)));
        usort($games, fn ($a, $b) => strcmp($a['date'] . ($a['time'] ?? '99'), $b['date'] . ($b['time'] ?? '99')) ?: $a['id'] <=> $b['id']);
        return $games;
    }

    public static function parseForm(mixed $v): array
    {
        $arr = is_string($v) ? json_decode($v, true) : $v;
        return is_array($arr) ? array_values(array_filter($arr, fn ($x) => in_array($x, ['W', 'L', 'D'], true))) : [];
    }

    public static function toSeries(array $s): array
    {
        return [
            'id' => (int) $s['id'],
            'name' => self::str($s['name'] ?? null),
            'shortName' => self::str($s['short_name'] ?? null) ?: self::str($s['name'] ?? null),
            'competition' => self::str($s['competition_name'] ?? null),
            'competitionOrder' => (int) ($s['competition_order'] ?? 0),
            'divisionOrder' => (int) ($s['division_order'] ?? 0),
            'order' => (int) ($s['order'] ?? 0),
            'organizationId' => (int) ($s['organization_id'] ?? 0),
            'organization' => self::str($s['organization_short_name'] ?? null) ?: self::str($s['organization_name'] ?? null),
            'hasRanking' => ((int) ($s['rule_with_rankings'] ?? $s['rule_with_ranking'] ?? 1)) !== 0,
        ];
    }

    public static function elements(mixed $data): array
    {
        return is_array($data) && isset($data['elements']) && is_array($data['elements']) ? $data['elements'] : [];
    }
}
