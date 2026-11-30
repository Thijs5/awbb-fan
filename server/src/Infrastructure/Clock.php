<?php

declare(strict_types=1);

namespace AwbbFan\Infrastructure;

use DateTimeImmutable;
use DateTimeZone;

/** Time source; tests replace it to control "now". */
class Clock
{
    public function now(): int
    {
        return time();
    }

    /** Today's date in Belgium, YYYY-MM-DD. */
    public function belgianToday(): string
    {
        return (new DateTimeImmutable('@' . $this->now()))
            ->setTimezone(new DateTimeZone('Europe/Brussels'))
            ->format('Y-m-d');
    }
}
