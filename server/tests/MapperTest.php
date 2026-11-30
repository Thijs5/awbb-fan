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
        same('Péronnes-lez-Binche', Mapper::tidyPlace('Péronnes-lez-binche'));
        same('Orp-Jauche', Mapper::tidyPlace('Orp-jauche'));
        same('Gilly (Charleroi)', Mapper::tidyPlace('Gilly (charleroi)'));
        same('Braine-le-Comte', Mapper::tidyPlace('braine-le-comte'));
    },
    'a club plays in its committee, not its address province' => function () {
        $orp = ['id' => 1298, 'name' => 'Orp Jauche', 'city' => 'Orp-jauche', 'province' => 'Bruxelles-Brabant-Wallon',
            'organizations_array' => [['id' => 3, 'short_name' => 'Liège'], ['id' => 6, 'short_name' => 'AWBB']],
            'bank_account_number' => 'BE00 0000', 'email' => 'x@example.com'];
        $club = Mapper::toClub($orp);
        same('Liège', $club['league']);
        same('Bruxelles-Brabant-Wallon', $club['province']);
        same('Orp-Jauche', $club['city']);
        check(!str_contains(json_encode($club), 'BE00') && !str_contains(json_encode($club), 'example.com'), 'private field leaked');
        same('National', Mapper::clubLeague(['organizations_array' => [['short_name' => 'National'], ['short_name' => 'AWBB']]]));
        same('Hainaut', Mapper::clubLeague(['organizations_array' => [['short_name' => 'National'], ['short_name' => 'Hainaut']]]));
        same('Namur', Mapper::clubLeague(['province' => 'Namur']));
    },
    'only accepts upload paths as logos' => function () {
        same('/img/uploads/club1/a.png', Mapper::logoPath('/uploads/club1/a.png'));
        same(null, Mapper::logoPath('../etc/passwd'));
        same(null, Mapper::logoPath(null));
    },
];
