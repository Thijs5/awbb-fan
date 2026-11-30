<?php

declare(strict_types=1);

/** A raw AWBB game record, including the private fields the mapper must drop. */
function rawGame(array $override = []): array
{
    return $override + [
        'id' => 1, 'reference' => 'BW1', 'serie_id' => 9, 'date' => '2026-10-24', 'time' => '17:00:00', 'venue_id' => 118,
        'home_team_id' => 1, 'away_team_id' => 2, 'home_score' => 40, 'away_score' => 47, 'game_status_id' => 2,
        'date_status_id' => 0, 'home_forfeit_status_id' => 0, 'away_forfeit_status_id' => 0, 'round' => '4',
        'home_team_pin' => '1234', 'away_team_pin' => '5678', 'code' => 'SECRET', 'fees' => '50',
        'serie_name' => 'P3 Dames A', 'serie_short_name' => 'P3D A',
        'home_team_name' => 'P3D RBC Auderghem', 'home_team_short_name' => 'RBC Auderghem',
        'away_team_name' => 'P3D CRBB The Runners B', 'away_team_short_name' => 'CRBB The Runners B',
        'home_club_id' => 10, 'away_club_id' => 20, 'home_club_name' => 'RBC Auderghem', 'away_club_name' => 'CRBB The Runners',
        'home_club_logo_img_url' => 'uploads/a.png', 'away_club_logo_img_url' => '/uploads2/b.png',
        'home_team_jersey_color' => 'Mauve', 'home_team_short_color' => 'Mauve',
        'away_team_jersey_color' => 'Bleu', 'away_team_short_color' => 'Blanc',
        'venue_name' => 'CS Auderghem', 'venue_city' => 'Auderghem',
    ];
}
