<?php

declare(strict_types=1);

namespace AwbbFan\Features\Series;

use AwbbFan\Basketball\Catalog;
use AwbbFan\Http\Request;
use AwbbFan\Http\Response;

/** GET /api/series/{id}/form — recent results by team in a current series. */
final class ShowForm
{
    public function __construct(private readonly Catalog $awbb)
    {
    }

    public function __invoke(Request $request): Response
    {
        $series = $this->awbb->series($request->id('id'), currentOnly: true);
        if (!$series) {
            return Response::notFound();
        }
        $standings = $series['hasRanking'] ? $this->awbb->standings($series['id']) : [];
        return Response::json((object) array_column($standings, 'form', 'teamId'), 120);
    }
}
