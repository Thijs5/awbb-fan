<?php

declare(strict_types=1);

namespace AwbbFan\Http;

/** Maps `GET /path/{id}` patterns to handlers (callables taking a Request). */
final class Router
{
    /** @var list<array{0: string, 1: callable(Request): Response}> */
    private array $routes = [];

    /** AWBB ids are numeric; VBL GUIDs start with BVBL (spaces stored as `_`). */
    public const ID = '\d{1,9}|BVBL[0-9A-Za-z_]{1,40}';

    /** `{name}` matches an id (AWBB digits or a VBL GUID); everything else is literal. */
    public function get(string $pattern, callable $handler): self
    {
        $regex = '#^' . preg_replace('/\\\{(\w+)\\\}/', '(?P<$1>' . self::ID . ')', preg_quote($pattern, '#')) . '$#';
        $this->routes[] = [$regex, $handler];
        return $this;
    }

    /** Raw regex with named groups, for paths that are not just ids. */
    public function getRegex(string $regex, callable $handler): self
    {
        $this->routes[] = [$regex, $handler];
        return $this;
    }

    public function dispatch(Request $request): Response
    {
        if ($request->method !== 'GET' && $request->method !== 'HEAD') {
            return Response::text('Method not allowed', 405);
        }
        foreach ($this->routes as [$regex, $handler]) {
            if (preg_match($regex, $request->path, $m)) {
                return $handler($request->withParams(array_filter($m, 'is_string', ARRAY_FILTER_USE_KEY)));
            }
        }
        return Response::notFound();
    }
}
