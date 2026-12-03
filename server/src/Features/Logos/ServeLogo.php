<?php

declare(strict_types=1);

namespace AwbbFan\Features\Logos;

use AwbbFan\Http\Request;
use AwbbFan\Http\Response;
use AwbbFan\Infrastructure\Config;
use AwbbFan\Infrastructure\Upstream;

/** GET /img/uploads/... — AWBB club logos that are not in the prebuilt public/logos set. */
final class ServeLogo
{
    public function __construct(
        private readonly LogoImages $images,
        private readonly Upstream $upstream,
        private readonly Config $config,
    ) {
    }

    public function __invoke(Request $request): Response
    {
        $path = $request->params['path'];
        if (str_contains($path, '..')) {
            return Response::text('Not found', 404);
        }
        return $this->images->respond("img/$path", fn () => $this->upstream->image($this->config->imgOrigin . '/' . $path));
    }
}
