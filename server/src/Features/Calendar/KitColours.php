<?php

declare(strict_types=1);

namespace AwbbFan\Features\Calendar;

/**
 * Kit colours are free text entered by clubs ("Bleu", "Noir avec ligne jaune",
 * "Bordeuax et bleu"…). Finds the colour words (FR/NL/EN) and prefixes emoji
 * circles as a visual aid. Mirrors shared/colors.ts used by the app.
 */
final class KitColours
{
    private const WORDS = [
        'red' => ['rouge', 'rood', 'red', 'bordeaux', 'bordeuax', 'bordo', 'grenat', 'cerise'],
        'orange' => ['orange', 'oranje'],
        'yellow' => ['jaune', 'geel', 'yellow', 'or', 'goud', 'gold', 'dore'],
        'green' => ['vert', 'verte', 'groen', 'green', 'kaki'],
        'blue' => ['bleu', 'bleue', 'blauw', 'blue', 'marine', 'navy', 'ciel', 'azur', 'turquoise'],
        'purple' => ['mauve', 'violet', 'violette', 'paars', 'purple', 'lila', 'magenta', 'pourpre'],
        'pink' => ['rose', 'roze', 'pink', 'fuchsia'],
        'brown' => ['brun', 'brune', 'bruin', 'brown', 'marron'],
        'black' => ['noir', 'noire', 'zwart', 'black'],
        'white' => ['blanc', 'blanche', 'wit', 'white'],
        'grey' => ['gris', 'grise', 'grijs', 'grey', 'gray', 'argent', 'zilver', 'silver', 'anthracite'],
    ];

    /** Pink and grey have no circle emoji. */
    private const EMOJI = [
        'red' => '🔴', 'orange' => '🟠', 'yellow' => '🟡', 'green' => '🟢', 'blue' => '🔵',
        'purple' => '🟣', 'brown' => '🟤', 'black' => '⚫', 'white' => '⚪',
    ];

    /** @return list<string> */
    public static function parse(?string $text): array
    {
        if ($text === null || $text === '') {
            return [];
        }
        $plain = strtolower(self::stripAccents($text));
        $out = [];
        foreach (preg_split('/[^a-z]+/', $plain, flags: PREG_SPLIT_NO_EMPTY) as $token) {
            foreach (self::WORDS as $colour => $words) {
                if (in_array($token, $words, true) && !in_array($colour, $out, true)) {
                    $out[] = $colour;
                }
            }
        }
        return $out;
    }

    /** "🔵 Bleu" / "⚫🟡 Noir avec ligne jaune" / "Rose". */
    public static function withEmoji(string $text): string
    {
        $dots = implode('', array_map(fn ($c) => self::EMOJI[$c] ?? '', self::parse($text)));
        return $dots === '' ? $text : "$dots $text";
    }

    private static function stripAccents(string $s): string
    {
        if (class_exists(\Normalizer::class)) {
            return (string) preg_replace('/\p{Mn}/u', '', \Normalizer::normalize($s, \Normalizer::FORM_D));
        }
        return strtr($s, ['é' => 'e', 'è' => 'e', 'ê' => 'e', 'É' => 'E', 'à' => 'a', 'â' => 'a', 'ô' => 'o', 'û' => 'u', 'ç' => 'c', 'ï' => 'i']);
    }
}
