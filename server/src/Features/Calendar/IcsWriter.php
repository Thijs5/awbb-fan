<?php

declare(strict_types=1);

namespace AwbbFan\Features\Calendar;

/** iCalendar (RFC 5545) feed for a list of games. */
final class IcsWriter
{
    private const BRUSSELS_TZ = [
        'BEGIN:VTIMEZONE',
        'TZID:Europe/Brussels',
        'X-LIC-LOCATION:Europe/Brussels',
        'BEGIN:DAYLIGHT',
        'TZOFFSETFROM:+0100',
        'TZOFFSETTO:+0200',
        'TZNAME:CEST',
        'DTSTART:19700329T020000',
        'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
        'END:DAYLIGHT',
        'BEGIN:STANDARD',
        'TZOFFSETFROM:+0200',
        'TZOFFSETTO:+0100',
        'TZNAME:CET',
        'DTSTART:19701025T030000',
        'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
        'END:STANDARD',
        'END:VTIMEZONE',
    ];

    public static function escape(string $s): string
    {
        return (string) preg_replace(['/\\\\/', '/\r?\n/', '/([,;])/'], ['\\\\\\\\', '\\\\n', '\\\\$1'], $s);
    }

    /** Fold lines to at most 75 octets without splitting UTF-8 characters (RFC 5545 §3.1). */
    public static function fold(string $line): string
    {
        if (strlen($line) <= 75) {
            return $line;
        }
        $parts = [];
        $current = '';
        foreach (mb_str_split($line) as $ch) {
            $limit = $parts ? 74 : 75; // continuation lines start with a space
            if (strlen($current) + strlen($ch) > $limit) {
                $parts[] = $current;
                $current = '';
            }
            $current .= $ch;
        }
        $parts[] = $current;
        return implode("\r\n ", $parts);
    }

    /**
     * @param list<array> $games
     * @param array<int, array> $seriesById
     * @param array<int, array> $standings by team id
     * @param list<array> $pool games used to find previous meetings
     */
    public static function calendar(
        string $name,
        array $games,
        string $lang,
        string $origin,
        array $seriesById = [],
        array $standings = [],
        ?array $pool = null,
        ?int $now = null,
    ): string {
        $w = Words::for($lang);
        $stamp = gmdate('Ymd\THis\Z', $now ?? time());
        $pool ??= $games;
        $lines = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//awbb-fan//calendar//' . strtoupper($lang),
            'CALSCALE:GREGORIAN',
            'METHOD:PUBLISH',
            'X-WR-CALNAME:' . self::escape("{$w['games']} – $name"),
            'X-WR-TIMEZONE:Europe/Brussels',
            'X-WR-CALDESC:' . self::escape($w['source']),
            'REFRESH-INTERVAL;VALUE=DURATION:PT3H',
            'X-PUBLISHED-TTL:PT3H',
            ...self::BRUSSELS_TZ,
        ];

        foreach ($games as $g) {
            $date = str_replace('-', '', $g['date']);
            $lines[] = 'BEGIN:VEVENT';
            $lines[] = "UID:game-{$g['id']}@awbb-fan";
            $lines[] = "DTSTAMP:$stamp";
            if ($g['time']) {
                $lines[] = 'DTSTART;TZID=Europe/Brussels:' . $date . 'T' . str_replace(':', '', $g['time']) . '00';
                $lines[] = 'DURATION:PT2H';
            } else {
                $lines[] = "DTSTART;VALUE=DATE:$date";
                $lines[] = 'DTEND;VALUE=DATE:' . date('Ymd', strtotime($g['date'] . ' +1 day'));
            }
            $lines[] = 'SUMMARY:' . self::escape(Notes::summary($g, $lang));
            $address = Notes::address($g);
            if ($address !== '') {
                $lines[] = 'LOCATION:' . self::escape($address);
            }
            if (($g['venue']['lat'] ?? null) !== null && ($g['venue']['lng'] ?? null) !== null) {
                $lines[] = "GEO:{$g['venue']['lat']};{$g['venue']['lng']}";
            }
            $notes = Notes::description($g, $lang, $origin, $seriesById[$g['seriesId']] ?? null, $standings, $pool);
            $lines[] = 'DESCRIPTION:' . self::escape($notes);
            $lines[] = "URL:$origin/match/{$g['seriesId']}/{$g['id']}";
            $lines[] = 'CATEGORIES:' . implode(',', array_map(self::escape(...), ['Basketball', $g['seriesShort']]));
            $lines[] = 'STATUS:' . match ($g['status']) {
                'cancelled' => 'CANCELLED',
                'postponed' => 'TENTATIVE',
                default => 'CONFIRMED',
            };
            $lines[] = 'TRANSP:OPAQUE';
            $lines[] = 'END:VEVENT';
        }
        $lines[] = 'END:VCALENDAR';
        return implode("\r\n", array_map(self::fold(...), $lines)) . "\r\n";
    }
}
