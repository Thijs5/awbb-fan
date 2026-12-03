<?php

declare(strict_types=1);

namespace AwbbFan\Basketball;

/**
 * Links VBL's national games, teams and venues to AWBB's copies (ADR 0011).
 *
 * Both federations publish Basketball Belgium's competitions. A game played in
 * both sources is recognised by its date and score; each such game votes for a
 * VBL team → AWBB team and VBL venue → AWBB venue link. Unplayed games are then
 * matched by their two linked teams and date.
 */
final class NationalLinks
{
    /**
     * @param list<array> $awbbGames mapped AWBB games of national series
     * @param list<array> $vblGames mapped VBL games of national series
     * @return array{teams: array<string, array>, venues: array<string, int>, games: array<int, string>}
     *   teams: VBL team id → AWBB side (without score); games: AWBB game id → VBL game id
     */
    public static function build(array $awbbGames, array $vblGames): array
    {
        $byResult = [];
        foreach ($awbbGames as $g) {
            if ($key = self::resultKey($g)) {
                $byResult[$key] = isset($byResult[$key]) ? false : $g; // ambiguous keys are not used
            }
        }

        // The same on the VBL side: two VBL games with one date and score could both claim one AWBB game.
        $vblKeys = [];
        foreach ($vblGames as $v) {
            if ($key = self::resultKey($v)) {
                $vblKeys[$key] = ($vblKeys[$key] ?? 0) + 1;
            }
        }

        $teamVotes = [];
        $venueVotes = [];
        $sides = [];
        $games = [];
        foreach ($vblGames as $v) {
            $key = self::resultKey($v);
            $a = $key && $vblKeys[$key] === 1 ? ($byResult[$key] ?? false) : false;
            if (!$a) {
                continue;
            }
            $games[$a['id']] = $v['id'];
            foreach (['home', 'away'] as $w) {
                $vt = (string) $v[$w]['teamId'];
                $at = $a[$w]['teamId'];
                $teamVotes[$vt][$at] = ($teamVotes[$vt][$at] ?? 0) + 1;
                $sides[$at] = self::side($a[$w]); // later games win: newest kit and crest
            }
            if ($v['venue']['id'] !== null && $a['venue']['id'] !== null) {
                $venueVotes[$v['venue']['id']][$a['venue']['id']] = ($venueVotes[$v['venue']['id']][$a['venue']['id']] ?? 0) + 1;
            }
        }

        $teams = [];
        foreach ($teamVotes as $vt => $votes) {
            arsort($votes);
            $teams[$vt] = $sides[array_key_first($votes)];
        }
        $venues = [];
        foreach ($venueVotes as $vv => $votes) {
            arsort($votes);
            $venues[$vv] = (int) array_key_first($votes);
        }

        // Unplayed (or unscored) games: same date and the same two linked teams.
        $byTeams = [];
        foreach ($awbbGames as $g) {
            if (!isset($games[$g['id']])) {
                $byTeams[$g['date'] . '|' . $g['home']['teamId'] . '|' . $g['away']['teamId']] = $g['id'];
            }
        }
        $linked = array_flip($games);
        foreach ($vblGames as $v) {
            $h = $teams[(string) $v['home']['teamId']]['teamId'] ?? null;
            $w = $teams[(string) $v['away']['teamId']]['teamId'] ?? null;
            $id = $h !== null && $w !== null ? ($byTeams["{$v['date']}|$h|$w"] ?? null) : null;
            if ($id !== null && !isset($linked[$v['id']])) {
                $games[$id] = $v['id'];
            }
        }

        return ['teams' => $teams, 'venues' => $venues, 'games' => $games];
    }

    private static function resultKey(array $g): ?string
    {
        return $g['status'] === 'played' && $g['home']['score'] !== null && $g['away']['score'] !== null
            ? "{$g['date']}|{$g['home']['score']}|{$g['away']['score']}"
            : null;
    }

    private static function side(array $s): array
    {
        return array_intersect_key($s, array_flip(['teamId', 'team', 'teamFull', 'clubId', 'club', 'logo', 'jersey', 'shorts']));
    }
}
