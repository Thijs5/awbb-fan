<?php

declare(strict_types=1);

namespace AwbbFan\Awbb;

final class Game
{
    public static function hasScore(array $game): bool
    {
        return $game['status'] === 'played' && $game['home']['score'] !== null && $game['away']['score'] !== null;
    }
}
