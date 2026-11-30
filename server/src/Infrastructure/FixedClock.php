<?php

declare(strict_types=1);

namespace AwbbFan\Infrastructure;

/** Fixed clock for tests. */
final class FixedClock extends Clock
{
    public function __construct(public int $time)
    {
    }

    public function now(): int
    {
        return $this->time;
    }
}
