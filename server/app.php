<?php

declare(strict_types=1);

// Composition root: wires the slices to their routes. See docs/adr/0003.

use AwbbFan\Awbb\Queries;
use AwbbFan\Basketball\Catalog;
use AwbbFan\Features\Calendar\CalendarFeed;
use AwbbFan\Features\Clubs\ListClubs;
use AwbbFan\Features\Clubs\ShowClub;
use AwbbFan\Features\Logos\LogoImages;
use AwbbFan\Features\Logos\ServeLogo;
use AwbbFan\Features\Logos\ServeVblLogo;
use AwbbFan\Features\Meta\ShowMeta;
use AwbbFan\Features\Series\ListSeries;
use AwbbFan\Features\Series\ShowSeries;
use AwbbFan\Features\Series\ShowForm;
use AwbbFan\Features\Share\PreviewImage;
use AwbbFan\Features\Share\ShowPage;
use AwbbFan\Features\Teams\ShowTeam;
use AwbbFan\Http\Request;
use AwbbFan\Http\Response;
use AwbbFan\Http\Router;
use AwbbFan\Infrastructure\Cache;
use AwbbFan\Infrastructure\Config;
use AwbbFan\Infrastructure\Upstream;
use AwbbFan\Infrastructure\UpstreamError;
use AwbbFan\Vbl\Queries as VblQueries;

require __DIR__ . '/autoload.php';

$config = Config::load();
$cache = new Cache($config->dataDir . '/cache.sqlite');
$upstream = new Upstream($config, $cache);
$awbbQueries = new Queries($upstream, $cache);
$vblQueries = new VblQueries($upstream, $cache, $awbbQueries->gamesTtl(...));
$awbb = new Catalog($awbbQueries, $vblQueries, $cache);
$logos = new LogoImages($cache);
$webRoot = dirname(__DIR__);
$page = new ShowPage($awbb, new PreviewImage($webRoot), $webRoot . '/index.html');

$router = (new Router())
    ->get('/api/meta', new ShowMeta($awbb))
    ->get('/api/clubs', new ListClubs($awbb))
    ->get('/api/clubs/{id}', new ShowClub($awbb))
    ->get('/api/teams/{id}', new ShowTeam($awbb))
    ->get('/api/series', new ListSeries($awbb))
    ->get('/api/series/{id}', new ShowSeries($awbb))
    ->get('/api/series/{id}/form', new ShowForm($awbb))
    ->get('/ics/club/{id}.ics', new CalendarFeed($awbb, 'club'))
    ->get('/ics/team/{id}.ics', new CalendarFeed($awbb, 'team'))
    ->get('/ics/series/{id}.ics', new CalendarFeed($awbb, 'series'))
    ->get('/ics/game/{seriesId}/{id}.ics', new CalendarFeed($awbb, 'game'))
    ->getRegex('#^/(?:clubs|competitions|search|components)?$#', $page)
    ->get('/club/{id}', $page)
    ->get('/team/{id}', $page)
    ->get('/series/{id}', $page)
    ->get('/match/{seriesId}/{game}', $page)
    ->getRegex('#^/social/(?P<image>home|clubs|competitions|search|components|(?:club|team|series)/(?P<id>' . Router::ID . ')|match/(?P<seriesId>' . Router::ID . ')/(?P<game>' . Router::ID . '))\.jpg$#', $page)
    ->getRegex('#^/img/(?P<path>uploads\d*/[\w./%-]+\.(?:png|jpe?g|gif|webp|svg))$#i', new ServeLogo($logos, $upstream, $config))
    ->getRegex('#^/img/vbl/(?P<id>BVBL\d{1,6})\.webp$#', new ServeVblLogo($logos, $upstream, $vblQueries));

$request = Request::fromGlobals();
try {
    $response = $router->dispatch($request);
} catch (UpstreamError $e) {
    error_log('bbs: ' . $e->getMessage());
    $notFound = $e->status === 404;
    $response = str_starts_with($request->path, '/ics/')
        ? Response::text($notFound ? 'Not found' : 'Temporarily unavailable', $notFound ? 404 : 503)
        : Response::json(['error' => $notFound ? 'not_found' : 'upstream_unavailable'], 0, $notFound ? 404 : 503);
} catch (Throwable $e) {
    error_log('awbb-fan: ' . $e);
    $response = Response::json(['error' => 'server_error'], 0, 500);
}

$response->send($request->method);
Cache::runDeferred();
