<?php

declare(strict_types=1);

namespace AwbbFan\Features\Share;

use AwbbFan\Awbb\Game;
use AwbbFan\Basketball\Catalog;
use AwbbFan\Http\Request;
use AwbbFan\Http\Response;
use AwbbFan\Infrastructure\UpstreamError;

/** Serves the initial HTML metadata and the JPEG drawn from the same public preview data. */
final class ShowPage
{
    private const NAME = 'BBS · Belgium Basket Scores';
    private const DESCRIPTION = 'Matchs, scores, classements et calendriers du basket belge.';

    public function __construct(
        private readonly Catalog $awbb,
        private readonly PreviewImage $image,
        private readonly string $index,
    ) {
    }

    public function __invoke(Request $request): Response
    {
        $imagePath = $request->params['image'] ?? null;
        $path = $imagePath ?? (trim($request->path, '/') ?: 'home');
        $kind = explode('/', $path, 2)[0];
        $param = (string) ($request->params['seriesId'] ?? $request->params['id'] ?? '0');
        $id = ctype_digit($param) ? (int) $param : $param;
        $game = (string) ($request->params['game'] ?? '0');
        try {
            $card = $this->details($kind, $id, ctype_digit($game) ? (int) $game : $game);
        } catch (UpstreamError $e) {
            error_log('bbs: social preview: ' . $e->getMessage());
            $card = null;
        }

        $fallback = $request->origin . '/brand/social-preview.jpg';
        if ($imagePath !== null) {
            return $card && $this->image->available()
                ? new Response(200, $this->image->render($card), [
                    'Content-Type' => 'image/jpeg',
                    'Cache-Control' => 'public, max-age=300',
                ])
                : new Response(302, '', ['Location' => $fallback, 'Cache-Control' => 'no-store']);
        }

        $html = file_get_contents($this->index);
        if ($html === false) {
            return Response::text('Application unavailable', 503);
        }
        $dynamic = $card && $this->image->available();
        // Changes to the result or fixture change the image URL when a social app refreshes the page.
        $version = $dynamic ? substr(hash('sha256', serialize($card)), 0, 12) : '';
        $meta = [
            'og:type' => 'website',
            'og:site_name' => self::NAME,
            'og:locale' => 'fr_BE',
            'og:title' => $dynamic ? ($card['imageTitle'] ?? $card['title']) : ($card['title'] ?? self::NAME),
            'og:description' => $dynamic ? $card['description'] : ($card['fallbackDescription'] ?? $card['description'] ?? self::DESCRIPTION),
            'og:url' => $request->origin . $request->path,
            'og:image' => $dynamic ? $request->origin . "/social/$path.jpg?v=$version" : $fallback,
            'og:image:type' => 'image/jpeg',
            'og:image:width' => (string) PreviewImage::WIDTH,
            'og:image:height' => (string) PreviewImage::HEIGHT,
            'og:image:alt' => $dynamic ? ($card['alt'] ?? $card['title']) : 'BBS · Belgium Basket Scores',
            'twitter:card' => 'summary_large_image',
        ];
        $tags = [];
        foreach ($meta as $key => $value) {
            $attribute = str_starts_with($key, 'og:') ? 'property' : 'name';
            $content = htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
            $tags[] = "<meta $attribute=\"$key\" content=\"$content\" />";
        }

        return new Response(200, str_replace('<!-- social-preview -->', implode("\n    ", $tags), $html), [
            'Content-Type' => 'text/html; charset=utf-8',
            'Cache-Control' => 'no-cache',
        ]);
    }

    private function details(string $kind, int|string $id, int|string $gameId): ?array
    {
        return match ($kind) {
            'home' => ['title' => self::NAME, 'description' => self::DESCRIPTION, 'artTitle' => 'Favoris', 'context' => 'Matchs · Scores · Classements'],
            'search' => ['title' => 'Recherche · BBS', 'description' => 'Retrouvez un club ou une équipe.', 'artTitle' => 'Recherche', 'context' => 'Clubs et équipes'],
            'components' => ['title' => 'Composants · BBS', 'description' => 'Galerie des composants de l’application.', 'artTitle' => 'Composants', 'context' => 'Cartes et éléments de l’application'],
            'clubs' => [
                'title' => 'Clubs de basket belges',
                'description' => 'Retrouvez les clubs, leurs équipes et leurs calendriers.',
                'rows' => array_map($this->clubRow(...), array_slice($this->awbb->clubs(), 0, 2)),
            ],
            'competitions' => [
                'title' => 'Compétitions de basket belges',
                'description' => 'Retrouvez les classements, les résultats et les prochains matchs.',
                'rows' => $this->competitionRows(),
            ],
            'club' => $this->club($id),
            'team' => $this->team($id),
            'series' => $this->series($id),
            'match' => $this->matchDetails($id, $gameId),
        };
    }

    private function clubRow(array $club): array
    {
        return [
            'name' => $club['name'],
            'subtitle' => implode(' · ', array_unique(array_filter([$club['city'], $club['league']]))),
            'clubId' => $club['id'],
        ];
    }

    private function competitionRows(): array
    {
        $rows = [];
        foreach ($this->awbb->seriesList($this->awbb->currentSeasonId()) as $series) {
            $rows[$series['name']] ??= ['name' => $series['name'], 'subtitle' => $series['organization']];
            if (count($rows) === 2) {
                break;
            }
        }
        return array_values($rows);
    }

    private function club(int|string $id): ?array
    {
        $club = $this->awbb->club($id);
        if (!$club) {
            return null;
        }
        return [
            'title' => $club['name'],
            'description' => 'Équipes, calendrier et résultats du club.',
            'context' => $this->clubRow($club)['subtitle'],
            'clubId' => $id,
        ];
    }

    private function team(int|string $id): ?array
    {
        $games = $this->awbb->teamGames($id, $this->awbb->currentSeasonId());
        if (!$games) {
            return null;
        }
        $first = $games[0];
        $team = $first['home']['teamId'] === $id ? $first['home'] : $first['away'];
        $series = array_count_values(array_column($games, 'series'));
        arsort($series);
        return [
            'title' => $team['teamFull'] ?: $team['team'],
            'description' => 'Calendrier et résultats de l’équipe.',
            'context' => $team['club'],
            'chip' => array_key_first($series),
            'clubId' => $team['clubId'],
        ];
    }

    private function series(int|string $id): ?array
    {
        $series = $this->awbb->series($id);
        if (!$series) {
            return null;
        }
        return [
            'title' => $series['name'],
            'description' => $series['hasRanking'] ? 'Classement, résultats et calendrier de la série.' : 'Résultats et calendrier de la série.',
            'context' => implode(' · ', array_filter([$series['organization'], $series['competition']])),
            'chip' => $series['hasRanking'] ? 'Classement' : 'Calendrier',
        ];
    }

    private function matchDetails(int|string $seriesId, int|string $gameId): ?array
    {
        if ($this->awbb->series($seriesId) === null) {
            return null;
        }
        foreach ($this->awbb->seriesGames($seriesId) as $game) {
            if ($game['id'] === $gameId) {
                return $this->matchPreview($game);
            }
        }
        return null;
    }

    private function matchPreview(array $game): array
    {
        $home = $game['home'];
        $away = $game['away'];
        $played = Game::hasScore($game);
        $result = $played ? "{$home['score']}–{$away['score']}" : '–';
        $status = match ($game['status']) {
            'postponed' => 'Match reporté',
            'cancelled' => 'Match annulé',
            'stopped' => 'Match arrêté',
            'played' => $played ? '' : 'Score indisponible',
            default => '',
        };
        $date = implode('/', array_reverse(explode('-', $game['date'])));
        if ($game['status'] === 'scheduled' && $game['time'] !== null) {
            $date .= ' à ' . $game['time'];
        }
        $venue = $game['venue']['name'] ?: $game['venue']['city'];
        $title = "{$home['team']} $result {$away['team']}";
        $description = implode(' · ', array_filter([$status, $venue]));
        $row = fn ($side, $opponent, $role) => [
            'name' => $side['team'],
            'clubId' => $side['clubId'],
            'role' => $side['forfeit'] ? "$role · Forfait" : $role,
            'score' => $played ? $side['score'] : null,
            'winner' => $played && !$side['forfeit'] && !$opponent['forfeit'] && $side['score'] > $opponent['score'],
        ];
        return [
            'title' => $title,
            'imageTitle' => 'Match',
            'description' => $description,
            'fallbackDescription' => implode(' · ', array_filter([$status, $date, $game['series'], $venue])),
            'alt' => implode(' · ', array_filter([$title, $date, $game['series'], $description])),
            'heading' => $game['series'],
            'date' => $date,
            'rows' => [$row($home, $away, 'DOMICILE'), $row($away, $home, 'EXTÉRIEUR')],
        ];
    }
}
