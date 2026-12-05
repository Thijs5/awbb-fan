<?php

declare(strict_types=1);

use AwbbFan\Awbb\Queries as AwbbQueries;
use AwbbFan\Basketball\Catalog;
use AwbbFan\Basketball\NationalLinks;
use AwbbFan\Infrastructure\Cache;
use AwbbFan\Infrastructure\Config;
use AwbbFan\Infrastructure\Upstream;
use AwbbFan\Vbl\Mapper;
use AwbbFan\Vbl\Queries as VblQueries;

/** A raw VBL game, including the referee names the mapper must drop. */
function rawVblGame(array $over = []): array
{
    return $over + [
        'guid' => 'BVBL26279180NAHSE21AHD',
        'wedID' => 'NAHSE21AHD10',
        'tTGUID' => 'BVBL1226HSE  1',
        'tTNaam' => 'Gent-Oost Eagles HSE A',
        'tUGUID' => 'BVBL1505HSE  1',
        'tUNaam' => 'Phantoms Basket Boom HSE A',
        'datumString' => '29-11-2026',
        'beginTijd' => '17.15',
        'gespeeld' => 'G',
        'uitslag' => ' 64- 84',
        'accGUID' => 'BVBL100319',
        'accNaam' => 'Eagles HQ',
        'pouleGUID' => 'BVBL26279180NAHSE21A',
        'pouleNaam' => 'Top Division Men 2 A',
        'wedOff' => ['Referee Secretname'],
    ];
}

function awbbSide(int $team, int $club, ?int $score): array
{
    return ['teamId' => $team, 'team' => "Team $team", 'teamFull' => "TDM2 Team $team", 'clubId' => $club, 'club' => "Club $club",
        'logo' => "/img/uploads/$club.png", 'score' => $score, 'forfeit' => false, 'jersey' => 'Bleu', 'shorts' => 'Blanc'];
}

function awbbGame(int $id, string $date, int $home, int $away, ?int $hs = null, ?int $as = null, int $venue = 627): array
{
    return ['id' => $id, 'date' => $date, 'status' => $hs === null ? 'scheduled' : 'played',
        'home' => awbbSide($home, $home * 10, $hs), 'away' => awbbSide($away, $away * 10, $as), 'venue' => ['id' => $venue]];
}

return [
    'maps a played game with VBL ids and drops referees' => function () {
        $g = Mapper::toGame(rawVblGame());
        same('BVBL26279180NAHSE21AHD', $g['id']);
        same('2026-11-29', $g['date']);
        same('17:15', $g['time']);
        same('played', $g['status']);
        same('BVBL1226HSE__1', $g['home']['teamId']);
        same('BVBL1226', $g['home']['clubId']);
        same('Gent-Oost Eagles A', $g['home']['team']);
        same('HSE Gent-Oost Eagles A', $g['home']['teamFull']);
        same('Gent-Oost Eagles', $g['home']['club']);
        same([64, 84], [$g['home']['score'], $g['away']['score']]);
        same('BVBL100319', $g['venue']['id']);
        check(!str_contains(json_encode($g), 'Secretname'), 'referee leaked');
    },
    'reads forfeits and unplayed games' => function () {
        $g = Mapper::toGame(rawVblGame(['uitslag' => ' 20-  0  BFOR']));
        same([false, true], [$g['home']['forfeit'], $g['away']['forfeit']]);
        $n = Mapper::toGame(rawVblGame(['gespeeld' => 'N', 'uitslag' => '', 'beginTijd' => '']));
        same('scheduled', $n['status']);
        same(null, $n['home']['score']);
        same(null, $n['time']);
        same(null, Mapper::toGame(rawVblGame(['datumString' => ''])));
    },
    'reads a published VBL tournament result marked V' => function () {
        $g = Mapper::toGame(rawVblGame(['gespeeld' => 'V', 'uitslag' => ' 43- 42']));
        same('played', $g['status']);
        same([43, 42], [$g['home']['score'], $g['away']['score']]);
        $unscored = Mapper::toGame(rawVblGame(['gespeeld' => 'V', 'uitslag' => '']));
        same('scheduled', $unscored['status']);
    },
    'keeps only teams, series and venue addresses of a club' => function () {
        $detail = Mapper::toOrgDetail([[
            'guid' => 'BVBL1049', 'naam' => 'Orly Hasselt', 'email' => 'secret@example.org',
            'adres' => ['straat' => 'Private street'],
            'bestuur' => [['naam' => 'Board', 'achternaam' => 'Member', 'mobiel' => '0470000000', 'sGebDat' => '01-01-1970', 'email' => 'board@example.org']],
            'teams' => [['guid' => 'BVBL1049HSE  1', 'naam' => 'Orly Hasselt HSE A', 'categorie' => 'Heren Senioren',
                'poules' => [['guid' => 'BVBL26279120LIHSE21A', 'naam' => '2e Prov. Heren Limburg']]]],
            'accomms' => [['guid' => 'BVBL100610', 'naam' => 'Alverberg', 'telefoon' => '011000000',
                'adres' => ['straat' => 'Herkenrodesingel', 'huisNr' => '33', 'huisNrToev' => null, 'postcode' => '3500', 'plaats' => 'Hasselt']]],
        ]]);
        same('BVBL1049HSE__1', $detail['teams'][0]['id']);
        same('BVBL26279120LIHSE21A', $detail['teams'][0]['series'][0]['id']);
        same('Herkenrodesingel 33', $detail['venues']['BVBL100610']['street']);
        $json = json_encode($detail);
        foreach (['secret@', 'board@', '0470', '1970', 'Private street', '011000000'] as $private) {
            check(!str_contains($json, $private), "private field leaked: $private");
        }
    },
    'groups series like AWBB competitions' => function () {
        $national = Mapper::toSeries('BVBL26279180NAHSE21A', 'Top Division Men 2 A');
        same([7, 'National', 'Top Division', true], [$national['organizationId'], $national['organization'], $national['competition'], $national['hasRanking']]);
        $provincial = Mapper::toSeries('BVBL26279120LIHSE21A', '2e Prov. Heren Limburg', 'Heren Senioren');
        same(['Limburg', 'Senioren Limburg', 2], [$provincial['organization'], $provincial['competition'], $provincial['divisionOrder']]);
        $u21 = Mapper::toSeries('BVBL26279170IN2141A', 'U21 Niveau 1a A', 'U21 Jongens');
        $u14girls = Mapper::toSeries('BVBL26279170IN1441M', 'U14 Niveau 2', 'U14 Meisjes');
        $u10 = Mapper::toSeries('BVBL26279170IN1041A', 'U10 Niveau 4 A', 'U10 Gemengd');
        same('U21 Jongens VBL', $u21['competition']);
        check($u21['competitionOrder'] < $u14girls['competitionOrder'] && $u14girls['competitionOrder'] < $u10['competitionOrder'], 'youth oldest first, minibasket last');
        same(false, Mapper::toSeries('BVBL26279180BNAHSE16', 'Beker van België Heren 1/16e finale')['hasRanking']);
        same('Beker van België', Mapper::toSeries('BVBL26279180BNAHSE16', 'Beker van België Heren 1/16e finale')['competition']);
    },
    'computes the last five results per team' => function () {
        $games = Mapper::toGames([
            rawVblGame(['guid' => 'BVBL1', 'datumString' => '01-10-2026', 'uitslag' => ' 70- 60']),
            rawVblGame(['guid' => 'BVBL2', 'datumString' => '08-10-2026', 'uitslag' => ' 50- 60']),
            rawVblGame(['guid' => 'BVBL3', 'datumString' => '15-10-2026', 'gespeeld' => 'N', 'uitslag' => '']),
        ]);
        same(['W', 'L'], Mapper::formFromGames($games)['BVBL1226HSE__1']);
        same(['L', 'W'], Mapper::formFromGames($games)['BVBL1505HSE__1']);
    },
    'a provincial schedule does not build national links on a cold links cache' => function () {
        $cache = new Cache(':memory:');
        $upstream = new Upstream(new Config(upstreamBudgetPerMinute: 0, vblBudgetPerMinute: 0), $cache);
        $awbb = new AwbbQueries($upstream, $cache);
        $vbl = new VblQueries($upstream, $cache, $awbb->gamesTtl(...));
        $catalog = new Catalog($awbb, $vbl, $cache);
        $series = 'BVBL26279120LIHSE21A';
        $game = Mapper::toGame(rawVblGame(['pouleGUID' => $series]));
        $org = ['id' => 'BVBL1226', 'ref' => 1226, 'name' => 'Gent-Oost Eagles', 'city' => 'Gent', 'region' => 'Oost-Vlaanderen'];
        $cache->write('vbl/orgs', [$org['id'] => $org], 60);
        $cache->write('clubs/v2', [], 60);
        $cache->write('seasons', [['id' => 75, 'current' => true]], 60);
        $cache->write('series/75', [], 60);
        $cache->write('vbl/index/v4', ['complete' => true, 'refreshing' => false, 'series' => [], 'venues' => []], 60);
        $cache->write("vbl/games/v2/poule/$series", [$game], 60);

        same($game['id'], $catalog->seriesGames($series)[0]['id']);
        same(null, $cache->read('links/national/last'));

        $cache->write('links/national/last', ['teams' => [], 'venues' => [$game['venue']['id'] => 123], 'games' => []], 60);
        same(123, $catalog->seriesGames($series)[0]['venue']['id'], 'reuse a known national venue link');
    },
    'links national teams, games and venues by date and score' => function () {
        $vbl = Mapper::toGames([
            rawVblGame(['guid' => 'BVBLG1', 'datumString' => '01-10-2026', 'uitslag' => ' 70- 60', 'accGUID' => 'BVBLV1']),
            rawVblGame(['guid' => 'BVBLG2', 'datumString' => '08-10-2026', 'tTGUID' => 'BVBL1505HSE  1', 'tUGUID' => 'BVBL1226HSE  1', 'uitslag' => ' 81- 79']),
            rawVblGame(['guid' => 'BVBLG3', 'datumString' => '06-02-2027', 'gespeeld' => 'N', 'uitslag' => '']),
            rawVblGame(['guid' => 'BVBLG4', 'datumString' => '13-02-2027', 'gespeeld' => 'N', 'uitslag' => '']),
        ]);
        $awbb = [
            awbbGame(1, '2026-10-01', 5, 6, 70, 60),
            awbbGame(2, '2026-10-08', 6, 5, 81, 79),
            awbbGame(3, '2027-02-06', 5, 6),
            awbbGame(4, '2026-11-27', 5, 6), // rescheduled in VBL: not linked
        ];
        $links = NationalLinks::build($awbb, $vbl);
        same(5, $links['teams']['BVBL1226HSE__1']['teamId']);
        same(6, $links['teams']['BVBL1505HSE__1']['teamId']);
        same('Bleu', $links['teams']['BVBL1226HSE__1']['jersey']);
        check(!isset($links['teams']['BVBL1226HSE__1']['score']), 'link carries no score');
        same(627, $links['venues']['BVBLV1']);
        same([1 => 'BVBLG1', 2 => 'BVBLG2', 3 => 'BVBLG3'], $links['games']);
    },
    'ignores results that occur twice on one day' => function () {
        $vbl = Mapper::toGames([rawVblGame(['guid' => 'BVBLG1', 'datumString' => '01-10-2026', 'uitslag' => ' 70- 60'])]);
        $links = NationalLinks::build([awbbGame(1, '2026-10-01', 5, 6, 70, 60), awbbGame(2, '2026-10-01', 7, 8, 70, 60)], $vbl);
        same([], $links['teams']);
        same([], $links['games']);
    },
    'ignores results that occur twice on one day in VBL' => function () {
        $vbl = Mapper::toGames([
            rawVblGame(['guid' => 'BVBLG1', 'datumString' => '01-10-2026', 'uitslag' => ' 70- 60']),
            rawVblGame(['guid' => 'BVBLG2', 'datumString' => '01-10-2026', 'tTGUID' => 'BVBL1300HSE  1', 'tUGUID' => 'BVBL1301HSE  1', 'uitslag' => ' 70- 60']),
        ]);
        $links = NationalLinks::build([awbbGame(1, '2026-10-01', 5, 6, 70, 60)], $vbl);
        same([], $links['teams']);
        same([], $links['games']);
    },
    'accepts VBL ids with lower-case letters' => function () {
        check(preg_match('#^(?:' . AwbbFan\Http\Router::ID . ')$#', 'BVBL26279180ORBBSH__Za') === 1, 'lower-case VBL game id rejected');
        check(preg_match('#^(?:' . AwbbFan\Http\Router::ID . ')$#', 'BVBL1049/../x') === 0, 'path characters accepted');
        same('BVBL1514xxx000', Mapper::id('BVBL1514xxx000'));
    },
];
