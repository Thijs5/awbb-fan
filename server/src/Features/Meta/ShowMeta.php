<?php

declare(strict_types=1);

namespace AwbbFan\Features\Meta;

use AwbbFan\Basketball\Catalog;
use AwbbFan\Http\Request;
use AwbbFan\Http\Response;

/** GET /api/meta — seasons and organisations. */
final class ShowMeta
{
    public function __construct(private readonly Catalog $awbb)
    {
    }

    public function __invoke(Request $request): Response
    {
        return Response::json(['seasons' => $this->awbb->seasons(), 'organizations' => $this->awbb->organizations()], 3600);
    }
}
