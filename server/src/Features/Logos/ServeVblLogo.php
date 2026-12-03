<?php

declare(strict_types=1);

namespace AwbbFan\Features\Logos;

use AwbbFan\Http\Request;
use AwbbFan\Http\Response;
use AwbbFan\Infrastructure\Upstream;
use AwbbFan\Vbl\Queries as VblQueries;

/** GET /img/vbl/{clubId}.webp — a Flemish club's logo from Basketbal Vlaanderen. */
final class ServeVblLogo
{
    public function __construct(
        private readonly LogoImages $images,
        private readonly Upstream $upstream,
        private readonly VblQueries $vbl,
    ) {
    }

    public function __invoke(Request $request): Response
    {
        $id = $request->params['id'];
        // Only clubs from the cached club list: unknown ids never reach VBL.
        if (!$this->vbl->isFlemishClub($this->vbl->org($id))) {
            return Response::text('Not found', 404);
        }
        return $this->images->respond("img/vbl/$id", fn () => $this->upstream->vblLogo($id));
    }
}
