<?php

declare(strict_types=1);

namespace AwbbFan\Vbl;

use AwbbFan\Awbb\Mapper as Awbb;

/**
 * Maps raw Basketbal Vlaanderen records to the public shapes in shared/types.ts.
 *
 * Only fields that are safe to show are copied: club details also carry board
 * members' addresses, phone numbers, e-mail addresses and birth dates, and
 * games carry referee names.
 *
 * Ids are VBL GUIDs ("BVBL1049"); team GUIDs contain spaces ("BVBL1049HSE  1"),
 * which become "_" so they fit in a URL path segment.
 */
final class Mapper
{
    /** Organisation per region code (characters 9–12 of a poule GUID). */
    private const REGIONS = [
        '9180' => [7, 'National'], // Basketball Belgium, same id as AWBB's "National"
        '9110' => [101, 'Antwerpen'],
        '9120' => [102, 'Limburg'],
        '9130' => [103, 'Oost-Vlaanderen'],
        '9140' => [104, 'Vlaams-Brabant'],
        '9150' => [105, 'West-Vlaanderen'],
    ];
    public const VBL = [100, 'VBL'];

    /** @return list<array{id: int, name: string, shortName: string}> */
    public static function organizations(): array
    {
        $orgs = [['id' => self::VBL[0], 'name' => 'Basketbal Vlaanderen', 'shortName' => self::VBL[1]]];
        foreach (self::REGIONS as [$id, $name]) {
            if ($id !== 7) {
                $orgs[] = ['id' => $id, 'name' => $name, 'shortName' => $name];
            }
        }
        return $orgs;
    }

    public static function seriesOrganizationId(string $id): int
    {
        return (self::REGIONS[substr($id, 8, 4)] ?? self::VBL)[0];
    }

    public static function id(mixed $guid): string
    {
        return str_replace(' ', '_', Awbb::str($guid));
    }

    public static function guid(string $id): string
    {
        return str_replace('_', ' ', $id);
    }

    /** "BVBL1049HSE__1" → "BVBL1049". */
    public static function clubOf(string $teamId): ?string
    {
        return preg_match('/^BVBL\d+/', $teamId, $m) ? $m[0] : null;
    }

    /** "Orly Hasselt HSE A" → "Orly Hasselt". */
    public static function clubName(string $team): string
    {
        return trim((string) preg_replace('/\s+[A-Z][A-Z0-9]{1,3}\s+[A-Z]$/', '', $team));
    }

    /**
     * Team names shaped like AWBB's: "Orly Hasselt G08 A" → short "Orly Hasselt A"
     * and full "G08 Orly Hasselt A" (category first, so chips can show "G08 A").
     * @return array{0: string, 1: string} short, full
     */
    public static function teamNames(string $name): array
    {
        return preg_match('/^(.+?)\s+([A-Z][A-Z0-9]{1,3})\s+([A-Z])$/', $name, $m)
            ? ["$m[1] $m[3]", "$m[2] $m[1] $m[3]"]
            : [$name, $name];
    }

    /** An entry of OrgList. @return array{id: string, ref: int|float|null, name: string, city: string, region: string} */
    public static function toOrg(array $o): array
    {
        return [
            'id' => self::id($o['guid'] ?? ''),
            'ref' => Awbb::num($o['stamNr'] ?? null),
            'name' => Awbb::str($o['naam'] ?? null),
            'city' => Awbb::tidyPlace(Awbb::str($o['plaats'] ?? null)),
            'region' => Awbb::str($o['regioNaam'] ?? null),
        ];
    }

    /** Served by ServeVblLogo. */
    public static function logoPath(string $orgId): string
    {
        return "/img/vbl/$orgId.webp";
    }

    public static function toClub(array $org, ?string $logo = null): array
    {
        return [
            'id' => $org['id'],
            'ref' => $org['ref'],
            'name' => $org['name'],
            'city' => $org['city'],
            'province' => $org['region'],
            'league' => $org['region'],
            'logo' => $logo,
        ];
    }

    /**
     * The parts of OrgDetailByGuid the app uses: teams with their series, and venues.
     * @return array{teams: list<array>, venues: array<string, array>}
     */
    public static function toOrgDetail(mixed $raw): array
    {
        $d = is_array($raw) && isset($raw[0]) && is_array($raw[0]) ? $raw[0] : [];
        $teams = [];
        foreach ($d['teams'] ?? [] as $t) {
            $teams[] = [
                'id' => self::id($t['guid'] ?? ''),
                'name' => Awbb::str($t['naam'] ?? null),
                'category' => self::category(Awbb::str($t['categorie'] ?? null)),
                'series' => array_map(fn ($p) => ['id' => self::id($p['guid'] ?? ''), 'name' => Awbb::str($p['naam'] ?? null)], $t['poules'] ?? []),
            ];
        }
        $venues = [];
        foreach ($d['accomms'] ?? [] as $a) {
            $adres = $a['adres'] ?? [];
            $venues[self::id($a['guid'] ?? '')] = [
                'name' => Awbb::str($a['naam'] ?? null),
                'street' => trim(Awbb::str($adres['straat'] ?? null) . ' ' . Awbb::str($adres['huisNr'] ?? null) . Awbb::str($adres['huisNrToev'] ?? null)),
                'zip' => Awbb::str($adres['postcode'] ?? null),
                'city' => Awbb::tidyPlace(Awbb::str($adres['plaats'] ?? null)),
            ];
        }
        return ['teams' => $teams, 'venues' => $venues];
    }

    /** "J16  U16 Jongens" → "U16 Jongens". */
    public static function category(string $c): string
    {
        return trim((string) preg_replace('/^[A-Z]\d{2}\s+/', '', $c));
    }

    public static function seriesHasRanking(string $name): bool
    {
        return !preg_match('/finale|voorronde|toernooi|oefen|final four/i', $name);
    }

    /**
     * Series metadata. Competitions are grouped like AWBB's ("Champ. Provincial
     * Seniors Liège"): seniors, youth per age group, cups and friendlies per organisation.
     * @param string $category the category of the series' teams, when known
     */
    public static function toSeries(string $id, string $name, string $category = ''): array
    {
        [$orgId, $org] = self::REGIONS[substr($id, 8, 4)] ?? self::VBL;
        $age = preg_match('/^U(\d+)/', $category, $a) ? (int) $a[1] : null;
        [$competition, $order] = match (true) {
            str_starts_with($name, 'Top Division') => ['Top Division', 0],
            (bool) preg_match('/^Beker van ([\p{Lu}][\p{L}-]*)/u', $name, $m) => ['Beker van ' . $m[1], 5],
            (bool) preg_match('/oefen/i', $name) => ["Oefenwedstrijden $org", 7],
            // One group per age, ordered like AWBB: youth from the oldest (boys, then girls), then minibasket (U12 and younger).
            $age !== null => ["$category $org", ($age > 12 ? 2 : 3) + (str_contains($category, 'Meisjes') ? 0.5 : 0) + (30 - $age) / 100],
            (bool) preg_match('/^(Heren|Dames)/', $category) => ["Senioren $org", 1],
            default => [$org, 8],
        };
        return [
            'id' => $id,
            'name' => $name,
            'shortName' => $name,
            'competition' => $competition,
            'competitionOrder' => $order,
            // Older youth first; seniors by level ("1e Prov.", "Top Division Men 2 A").
            'divisionOrder' => $age !== null ? 30 - $age : (preg_match('/(\d)/', $name, $d) ? (int) $d[1] : 9),
            'order' => 0,
            'organizationId' => $orgId,
            'organization' => $org,
            'hasRanking' => self::seriesHasRanking($name),
        ];
    }

    /** "13.00" → "13:00". */
    private static function time(mixed $t): ?string
    {
        return preg_match('/^(\d{1,2})[.:](\d{2})/', Awbb::str($t), $m) ? sprintf('%02d:%s', $m[1], $m[2]) : null;
    }

    /** "18-10-2026" → "2026-10-18". */
    private static function date(mixed $d): ?string
    {
        return preg_match('/^(\d{2})-(\d{2})-(\d{4})$/', Awbb::str($d), $m) ? "$m[3]-$m[2]-$m[1]" : null;
    }

    private static function side(string $guid, string $name, ?int $score, bool $forfeit): array
    {
        $id = self::id($guid);
        [$short, $full] = self::teamNames($name);
        return [
            'teamId' => $id,
            'team' => $short,
            'teamFull' => $full,
            'clubId' => self::clubOf($id),
            'club' => self::clubName($name),
            'logo' => null,
            'score' => $score,
            'forfeit' => $forfeit,
            'jersey' => null,
            'shorts' => null,
        ];
    }

    public static function toGame(array $g): ?array
    {
        $date = self::date($g['datumString'] ?? null);
        if (!$date || empty($g['guid']) || empty($g['tTGUID']) || empty($g['tUGUID'])) {
            return null;
        }
        // " 57- 47", " 20-  0  BFOR" (away forfeited)
        $result = preg_match('/^\s*(\d+)\s*-\s*(\d+)(?:\s+([AB])FOR)?/', Awbb::str($g['uitslag'] ?? null), $m) ? $m : null;
        // V also carries published tournament results, including the wheelchair competition.
        $played = $result !== null && in_array($g['gespeeld'] ?? '', ['G', 'V'], true);
        $forfeit = $played ? ($result[3] ?? '') : '';
        return [
            'id' => self::id($g['guid']),
            'ref' => Awbb::str($g['wedID'] ?? null),
            'date' => $date,
            'time' => self::time($g['beginTijd'] ?? null),
            'status' => $played ? 'played' : 'scheduled',
            'seriesId' => self::id($g['pouleGUID'] ?? ''),
            'series' => Awbb::str($g['pouleNaam'] ?? null),
            'seriesShort' => Awbb::str($g['pouleNaam'] ?? null),
            'round' => null,
            'week' => null,
            'home' => self::side($g['tTGUID'], Awbb::str($g['tTNaam'] ?? null), $played ? (int) $result[1] : null, $forfeit === 'A'),
            'away' => self::side($g['tUGUID'], Awbb::str($g['tUNaam'] ?? null), $played ? (int) $result[2] : null, $forfeit === 'B'),
            'venue' => [
                'id' => !empty($g['accGUID']) ? self::id($g['accGUID']) : null,
                'name' => Awbb::str($g['accNaam'] ?? null),
                'city' => '',
            ],
        ];
    }

    /** @return list<array> sorted like AWBB game lists */
    public static function toGames(mixed $raw): array
    {
        $games = array_values(array_filter(array_map(self::toGame(...), is_array($raw) ? array_filter($raw, 'is_array') : [])));
        usort($games, fn ($a, $b) => strcmp($a['date'] . ($a['time'] ?? '99'), $b['date'] . ($b['time'] ?? '99')) ?: strcmp($a['id'], $b['id']));
        return $games;
    }

    /** Standings from pouleByGuid; form is added from the games. */
    public static function toStandings(mixed $raw): array
    {
        $teams = is_array($raw) && isset($raw[0]['teams']) && is_array($raw[0]['teams']) ? $raw[0]['teams'] : [];
        $rows = [];
        foreach ($teams as $t) {
            $position = (int) trim(Awbb::str($t['rangNr'] ?? null));
            if ($position < 1) {
                continue;
            }
            $id = self::id($t['guid'] ?? '');
            $rows[] = [
                'position' => $position,
                'teamId' => $id,
                'team' => self::teamNames(Awbb::str($t['naam'] ?? null))[0],
                'clubId' => self::clubOf($id),
                'logo' => null,
                'played' => (int) ($t['wedAant'] ?? 0),
                'wins' => (int) ($t['wedWinst'] ?? 0),
                'losses' => (int) ($t['wedVerloren'] ?? 0),
                'draws' => (int) ($t['wedGelijk'] ?? 0),
                'forfeits' => (int) ($t['wedNOKD'] ?? 0),
                'pointsFor' => (int) ($t['ptVoor'] ?? 0),
                'pointsAgainst' => (int) ($t['ptTegen'] ?? 0),
                'points' => (int) ($t['wedPunt'] ?? 0),
                'form' => [],
            ];
        }
        usort($rows, fn ($a, $b) => $a['position'] <=> $b['position']);
        return $rows;
    }

    /** The last five results per team (oldest first), like AWBB's result_sequence. */
    public static function formFromGames(array $games): array
    {
        $form = [];
        foreach ($games as $g) {
            if ($g['status'] !== 'played' || $g['home']['score'] === null || $g['away']['score'] === null) {
                continue;
            }
            $h = $g['home']['score'] <=> $g['away']['score'];
            $form[(string) $g['home']['teamId']][] = $h > 0 ? 'W' : ($h < 0 ? 'L' : 'D');
            $form[(string) $g['away']['teamId']][] = $h < 0 ? 'W' : ($h > 0 ? 'L' : 'D');
        }
        return array_map(fn ($f) => array_slice($f, -5), $form);
    }
}
