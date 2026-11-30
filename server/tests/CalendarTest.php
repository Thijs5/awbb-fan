<?php

declare(strict_types=1);

use AwbbFan\Awbb\Mapper;
use AwbbFan\Features\Calendar\IcsWriter;
use AwbbFan\Features\Calendar\KitColours;
use AwbbFan\Features\Calendar\Notes;

require_once __DIR__ . '/fixtures.php';

function unfold(string $ics): string
{
    return str_replace("\r\n ", '', $ics);
}

function notesOf(string $ics): string
{
    preg_match("/\r\nDESCRIPTION:(.*)\r\n/", unfold($ics), $m);
    return str_replace(['\\n', '\\,', '\;'], ["\n", ',', ';'], $m[1]);
}

return [
    'escapes text' => function () {
        same('a\\,b\;c\\\\d\\ne', IcsWriter::escape("a,b;c\\d\ne"));
    },
    'folds at 75 octets without splitting characters' => function () {
        $line = 'SUMMARY:' . str_repeat('é', 80);
        $folded = IcsWriter::fold($line);
        foreach (explode("\r\n", $folded) as $l) {
            check(strlen($l) <= 75, 'line too long: ' . strlen($l));
        }
        same($line, str_replace("\r\n ", '', $folded));
    },
    'summary per language' => function () {
        $g = Mapper::toGame(rawGame());
        same('RBC Auderghem 40–47 CRBB The Runners B · P3D A', Notes::summary($g, 'fr'));
        $p = Mapper::toGame(rawGame(['game_status_id' => 6]));
        same('[Uitgesteld] RBC Auderghem – CRBB The Runners B · P3D A', Notes::summary($p, 'nl'));
    },
    'all-day event when the time is unknown' => function () {
        $ics = IcsWriter::calendar('X', [Mapper::toGame(rawGame(['time' => null]))], 'en', 'https://x', now: 0);
        check(str_contains($ics, 'DTSTART;VALUE=DATE:20261024'));
        check(str_contains($ics, 'DTEND;VALUE=DATE:20261025'));
    },
    'rich notes: kits with emoji, previous meeting, standings, venue' => function () {
        $earlier = Mapper::toGame(rawGame(['id' => 7, 'date' => '2026-09-01', 'home_team_id' => 2, 'away_team_id' => 1,
            'home_team_short_name' => 'CRBB The Runners B', 'away_team_short_name' => 'RBC Auderghem', 'home_score' => 50, 'away_score' => 41]));
        $g = Mapper::toGame(rawGame(['game_status_id' => 1]));
        $g['venue'] += ['street' => 'Chaussée de Wavre 1690', 'zip' => '1160', 'lat' => 50.8, 'lng' => 4.4];
        $series = [9 => ['competition' => 'Champ. Provincial Seniors BBW', 'organization' => 'Bxl-BW']];
        $standings = [1 => ['position' => 6, 'points' => 9], 2 => ['position' => 5, 'points' => 9]];
        $ics = IcsWriter::calendar('X', [$g], 'fr', 'https://fan.example', $series, $standings, [$earlier, $g], 0);
        $notes = notesOf($ics);
        check(str_contains($notes, 'P3 Dames A · Champ. Provincial Seniors BBW · Bxl-BW'), $notes);
        check(str_contains($notes, 'Journée 4 · Match n° BW1'), $notes);
        check(str_contains($notes, 'Statut: À jouer'), $notes);
        check(str_contains($notes, 'Rencontre précédente (01/09/2026): CRBB The Runners B 50–41 RBC Auderghem'), $notes);
        check(str_contains($notes, 'Domicile: RBC Auderghem · #6, 9 pts'), $notes);
        check(str_contains($notes, 'Tenue: 🟣 Mauve'), $notes);
        check(str_contains($notes, 'Tenue: 🔵 Bleu (maillot) / ⚪ Blanc (short)'), $notes);
        check(str_contains($notes, 'Salle: CS Auderghem, Chaussée de Wavre 1690, 1160 Auderghem'), $notes);
        check(str_contains($notes, 'Itinéraire: https://www.google.com/maps/search/?api=1&query=50.8,4.4'), $notes);
        check(str_contains($notes, 'Détails du match: https://fan.example/match/9/1'), $notes);
        check(str_contains(unfold($ics), "\r\nGEO:50.8;4.4\r\n"));
    },
    'games without a venue have no LOCATION, GEO or venue lines' => function () {
        $g = Mapper::toGame(rawGame(['venue_id' => null, 'venue_name' => null, 'venue_city' => null]));
        $ics = IcsWriter::calendar('X', [$g], 'fr', 'https://x', now: 0);
        check(!str_contains($ics, "\r\nLOCATION:"));
        check(!str_contains($ics, "\r\nGEO:"));
        $notes = notesOf($ics);
        check(!str_contains($notes, 'Salle') && !str_contains($notes, 'Itinéraire'), $notes);
        check(!str_contains($notes, "\n\n\n"), 'empty gap');
    },
    'kit colours from free text' => function () {
        same(['black', 'yellow'], KitColours::parse('Noir avec ligne jaune'));
        same(['red', 'blue'], KitColours::parse('Bordeuax et bleu'));
        same(['purple', 'white'], KitColours::parse('Mauve et Blanc'));
        same('🔵 Bleu', KitColours::withEmoji('Bleu'));
        same('Rose', KitColours::withEmoji('Rose'));
    },
];
