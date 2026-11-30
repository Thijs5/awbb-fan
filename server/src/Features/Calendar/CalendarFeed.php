<?php

declare(strict_types=1);

namespace AwbbFan\Features\Calendar;

use AwbbFan\Awbb\Queries;
use AwbbFan\Http\Request;
use AwbbFan\Http\Response;

/**
 * GET /ics/club/{id}.ics, /ics/team/{id}.ics, /ics/series/{id}.ics
 * Query: lang=fr|nl|en, season=<id>, teams=<id,id> (club feeds only).
 */
final class CalendarFeed
{
    public function __construct(
        private readonly Queries $awbb,
        private readonly string $kind,
    ) {
    }

    public function __invoke(Request $request): Response
    {
        $id = $request->int('id');
        $lang = Words::parseLang($request->query('lang'));
        $standings = [];
        $pool = null;

        if ($this->kind === 'series') {
            $series = $this->awbb->series($id);
            if (!$series) {
                return Response::text('Not found', 404);
            }
            $games = $this->awbb->seriesGames($id);
            foreach ($series['hasRanking'] ? $this->awbb->standings($id, $games) : [] as $row) {
                $standings[$row['teamId']] = $row;
            }
            $name = "{$series['name']} ({$series['organization']})";
            $seriesById = [$series['id'] => $series];
        } else {
            $season = $this->awbb->seasonFrom($request);
            $seriesById = array_column($this->awbb->seriesList($season), null, 'id');
            if ($this->kind === 'club') {
                $club = $this->awbb->club($id);
                if (!$club) {
                    return Response::text('Unknown club', 404);
                }
                $name = $club['name'];
                $games = $pool = $this->awbb->clubGames($id, $season);
                $teams = array_map('intval', array_filter(explode(',', $request->query('teams') ?? ''), 'ctype_digit'));
                if ($teams) {
                    $games = array_values(array_filter($games, fn ($g) => in_array($g['home']['teamId'], $teams, true) || in_array($g['away']['teamId'], $teams, true)));
                }
            } else {
                $games = $this->awbb->teamGames($id, $season);
                if (!$games) {
                    return Response::text('Unknown team or no games this season', 404);
                }
                $name = $games[0]['home']['teamId'] === $id ? $games[0]['home']['team'] : $games[0]['away']['team'];
            }
        }

        $body = IcsWriter::calendar($name, $this->awbb->withVenues($games), $lang, $request->origin, $seriesById, $standings, $pool);
        return new Response(200, $body, [
            'Content-Type' => 'text/calendar; charset=utf-8',
            'Content-Disposition' => "inline; filename=\"awbb-{$this->kind}-$id.ics\"",
            'Cache-Control' => 'public, max-age=900',
        ]);
    }
}
