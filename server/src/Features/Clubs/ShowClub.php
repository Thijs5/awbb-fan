<?php

declare(strict_types=1);

namespace AwbbFan\Features\Clubs;

use AwbbFan\Basketball\Catalog;
use AwbbFan\Http\Request;
use AwbbFan\Http\Response;

/** GET /api/clubs/{id} — a club and all its games this season. */
final class ShowClub
{
    public function __construct(private readonly Catalog $awbb)
    {
    }

    public function __invoke(Request $request): Response
    {
        // Only known clubs reach awbb.be: random ids cost no upstream calls.
        $club = $this->awbb->club($request->id('id'));
        if (!$club) {
            return Response::notFound();
        }
        $seasonId = $this->awbb->seasonFrom($request);
        $games = $this->awbb->clubGames($club['id'], $seasonId);
        return Response::json(['seasonId' => $seasonId, 'club' => $club, 'games' => $this->awbb->withVenues($games, geocode: false)], 120);
    }
}
