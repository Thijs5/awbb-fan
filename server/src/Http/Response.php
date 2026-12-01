<?php

declare(strict_types=1);

namespace AwbbFan\Http;

final class Response
{
    /** @param array<string, string> $headers */
    public function __construct(
        public readonly int $status,
        public readonly string $body,
        public readonly array $headers = [],
    ) {
    }

    public static function json(mixed $data, int $maxAge, int $status = 200): self
    {
        return new self($status, json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR), [
            'Content-Type' => 'application/json; charset=utf-8',
            'Cache-Control' => $status === 200 ? "public, max-age=$maxAge" : 'no-store',
        ]);
    }

    public static function notFound(): self
    {
        return self::json(['error' => 'not_found'], 0, 404);
    }

    public static function text(string $body, int $status = 200): self
    {
        return new self($status, $body, ['Content-Type' => 'text/plain; charset=utf-8', 'Cache-Control' => 'no-store']);
    }

    /** Sends the response, then lets the caller keep working (deferred cache refreshes). */
    public function send(string $method): void
    {
        $etag = '"' . substr(sha1($this->body), 0, 20) . '"';
        $notModified = $this->status === 200 && trim($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === $etag;
        http_response_code($notModified ? 304 : $this->status);
        foreach ($this->headers as $name => $value) {
            header("$name: $value");
        }
        header('X-Content-Type-Options: nosniff');
        if ($this->status === 200) {
            header("ETag: $etag");
        }
        if (!function_exists('fastcgi_finish_request')) {
            header('Connection: close');
        }
        if (!$notModified) {
            header('Content-Length: ' . strlen($this->body));
            if ($method !== 'HEAD') {
                echo $this->body;
            }
        }

        // Finish the HTTP response before deferred work runs.
        if (function_exists('fastcgi_finish_request')) {
            fastcgi_finish_request();
        } else {
            ignore_user_abort(true);
            while (ob_get_level() > 0) {
                ob_end_flush();
            }
            flush();
        }
    }
}
