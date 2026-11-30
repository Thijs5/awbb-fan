<?php

declare(strict_types=1);

namespace AwbbFan\Features\Clubs;

use AwbbFan\Awbb\Queries;
use AwbbFan\Http\Request;
use AwbbFan\Http\Response;

/** GET /api/clubs/{id} — a club and all its games this season. */
final class ShowClub
{
    public function __construct(private readonly Queries $awbb)
    {
    }

    public function __invoke(Request $request): Response
    {
        // Only known clubs reach awbb.be: random ids cost no upstream calls.
        $club = $this->awbb->club($request->int('id'));
        if (!$club) {
            return Response::notFound();
        }
        $games = $this->awbb->clubGames($club['id'], $this->awbb->seasonFrom($request));
        return Response::json(['club' => $club, 'games' => $this->awbb->withVenues($games)], 120);
    }
}
