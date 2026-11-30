<?php

declare(strict_types=1);

namespace AwbbFan\Http;

final class Request
{
    /** @param array<string, string> $query */
    public function __construct(
        public readonly string $method,
        public readonly string $path,
        public readonly array $query,
        public readonly string $origin,
        /** Values captured from the route pattern. */
        public readonly array $params = [],
    ) {
    }

    public static function fromGlobals(): self
    {
        $https = ($_SERVER['HTTPS'] ?? '') === 'on' || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
        $host = $_SERVER['HTTP_X_FORWARDED_HOST'] ?? $_SERVER['HTTP_HOST'] ?? 'localhost';
        return new self(
            $_SERVER['REQUEST_METHOD'] ?? 'GET',
            (string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH),
            array_map('strval', array_filter($_GET, 'is_scalar')),
            ($https ? 'https' : 'http') . '://' . preg_replace('/[^A-Za-z0-9.:-]/', '', $host),
        );
    }

    public function withParams(array $params): self
    {
        return new self($this->method, $this->path, $this->query, $this->origin, $params);
    }

    public function int(string $param): int
    {
        return (int) $this->params[$param];
    }

    public function query(string $name): ?string
    {
        $v = $this->query[$name] ?? null;
        return $v === null || $v === '' ? null : $v;
    }
}
