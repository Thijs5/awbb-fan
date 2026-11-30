<?php

declare(strict_types=1);

namespace AwbbFan\Infrastructure;

use RuntimeException;

/** awbb.be failed or refused; `status` is the HTTP status to answer with. */
final class UpstreamError extends RuntimeException
{
    public function __construct(string $message, public readonly int $status = 502)
    {
        parent::__construct($message);
    }
}
