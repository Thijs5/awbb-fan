<?php

declare(strict_types=1);

namespace AwbbFan\Features\Series;

use AwbbFan\Basketball\Catalog;
use AwbbFan\Http\Request;
use AwbbFan\Http\Response;

/** GET /api/series/{id} — series, standings and all games (also used by the match page). */
final class ShowSeries
{
    public function __construct(private readonly Catalog $awbb)
    {
    }

    public function __invoke(Request $request): Response
    {
        $series = $this->awbb->series($request->id('id'));
        if (!$series) {
            return Response::notFound();
        }
        $games = $this->awbb->seriesGames($series['id']);
        $standings = $series['hasRanking'] ? $this->awbb->standings($series['id'], $games) : [];
        return Response::json([
            'series' => $series,
            'standings' => $standings,
            'games' => $this->awbb->withVenues($games),
        ], 120);
    }
}
