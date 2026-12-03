<?php

declare(strict_types=1);

namespace AwbbFan\Features\Clubs;

use AwbbFan\Basketball\Catalog;
use AwbbFan\Http\Request;
use AwbbFan\Http\Response;

/** GET /api/clubs — all active clubs. */
final class ListClubs
{
    public function __construct(private readonly Catalog $awbb)
    {
    }

    public function __invoke(Request $request): Response
    {
        return Response::json($this->awbb->clubs(), 3600);
    }
}
