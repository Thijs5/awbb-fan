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
        $team = $games
            ? self::teamFromGame($id, $games[0])
            : $this->awbb->listedTeam($id, $seasonId);
        if ($team === null) {
            return Response::notFound();
        }

        $series = [];
        foreach ($games as $g) {
            $series[$g['seriesId']] ??= [
                'id' => $g['seriesId'],
                'name' => $g['series'],
                'shortName' => $g['seriesShort'],
                'hasRanking' => $this->awbb->offersTeamStandings($g['seriesId'], $g['series']),
                'games' => 0,
            ];
            $series[$g['seriesId']]['games']++;
        }
        usort($series, fn ($a, $b) => $b['games'] <=> $a['games']); // league (most games) first

        return Response::json([
            'seasonId' => $seasonId,
            'team' => $team,
            'series' => array_values($series),
            'games' => $this->awbb->withVenues($games, geocode: false),
        ], 120);
    }

    private static function teamFromGame(int|string $id, array $game): array
    {
        $side = $game['home']['teamId'] === $id ? $game['home'] : $game['away'];
        return [
            'id' => $id,
            'name' => $side['team'],
            'full' => $side['teamFull'],
            'clubId' => $side['clubId'],
            'club' => $side['club'],
            'logo' => $side['logo'],
        ];
    }
}
