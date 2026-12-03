<?php

declare(strict_types=1);

namespace AwbbFan\Features\Teams;

use AwbbFan\Basketball\Catalog;
use AwbbFan\Http\Request;
use AwbbFan\Http\Response;

/** GET /api/teams/{id} — a team, the series it plays in and its games. */
final class ShowTeam
{
    public function __construct(private readonly Catalog $awbb)
    {
    }

    public function __invoke(Request $request): Response
    {
        $id = $request->id('id');
        $seasonId = $this->awbb->seasonFrom($request);
        $games = $this->awbb->teamGames($id, $seasonId);
        if (!$games) {
            return Response::notFound();
        }
        $first = $games[0];
        $side = $first['home']['teamId'] === $id ? $first['home'] : $first['away'];

        $series = [];
        foreach ($games as $g) {
            $series[$g['seriesId']] ??= ['id' => $g['seriesId'], 'name' => $g['series'], 'shortName' => $g['seriesShort'], 'games' => 0];
            $series[$g['seriesId']]['games']++;
        }
        usort($series, fn ($a, $b) => $b['games'] <=> $a['games']); // league (most games) first

        return Response::json([
            'seasonId' => $seasonId,
            'team' => [
                'id' => $id,
                'name' => $side['team'],
                'full' => $side['teamFull'],
                'clubId' => $side['clubId'],
                'club' => $side['club'],
                'logo' => $side['logo'],
            ],
            'series' => array_values($series),
            'games' => $this->awbb->withVenues($games),
        ], 120);
    }
}
