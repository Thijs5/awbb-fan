<?php

declare(strict_types=1);

namespace AwbbFan\Features\Series;

use AwbbFan\Basketball\Catalog;
use AwbbFan\Http\Request;
use AwbbFan\Http\Response;

/** GET /api/series — every series of a season. */
final class ListSeries
{
    public function __construct(private readonly Catalog $awbb)
    {
    }

    public function __invoke(Request $request): Response
    {
        return Response::json($this->awbb->seriesList($this->awbb->seasonFrom($request)), 3600);
    }
}
