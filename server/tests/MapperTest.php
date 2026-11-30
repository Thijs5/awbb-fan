<?php

declare(strict_types=1);

use AwbbFan\Awbb\Mapper;

require_once __DIR__ . '/fixtures.php';

return [
    'maps a played game and drops private fields' => function () {
        $g = Mapper::toGame(rawGame());
        same('played', $g['status']);
        same('17:00', $g['time']);
        same(40, $g['home']['score']);
        same('/img/uploads2/b.png', $g['away']['logo']);
        same('Bleu', $g['away']['jersey']);
        $json = json_encode($g);
        check(!str_contains($json, '1234') && !str_contains($json, 'SECRET') && !str_contains($json, 'fees'), 'private field leaked');
    },
    'hides scores of unplayed games, skips BYE and trash' => function () {
        same(null, Mapper::toGame(rawGame(['game_status_id' => 1]))['home']['score']);
        same('postponed', Mapper::toGame(rawGame(['game_status_id' => 1, 'date_status_id' => 2]))['status']);
        same(null, Mapper::toGame(rawGame(['game_status_id' => 9])));
        same(null, Mapper::toGame(rawGame(['game_status_id' => 5])));
    },
    'sorts games by kickoff' => function () {
        $games = Mapper::toGames([rawGame(['id' => 2, 'date' => '2026-10-25']), rawGame(['id' => 3, 'time' => '15:00:00']), rawGame()]);
        same([3, 1, 2], array_column($games, 'id'));
    },
    'tidies lowercase place names' => function () {
        same('Bruxelles (Forest)', Mapper::tidyPlace('Bruxelles (forest)'));
        same('Péronnes-lez-binche', Mapper::tidyPlace('Péronnes-lez-binche'));
    },
    'only accepts upload paths as logos' => function () {
        same('/img/uploads/club1/a.png', Mapper::logoPath('/uploads/club1/a.png'));
        same(null, Mapper::logoPath('../etc/passwd'));
        same(null, Mapper::logoPath(null));
    },
];
