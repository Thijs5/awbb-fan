<?php

declare(strict_types=1);

namespace AwbbFan\Features\Calendar;

/** Calendar texts in FR / NL / EN. */
final class Words
{
    private const ALL = [
        'fr' => [
            'postponed' => 'Remis', 'cancelled' => 'Annulé', 'stopped' => 'Arrêté', 'forfeit' => 'forfait', 'games' => 'Matchs',
            'source' => 'Données awbb.be — application non officielle',
            'round' => 'Journée', 'gameNo' => 'Match n°', 'result' => 'Résultat', 'status' => 'Statut', 'scheduled' => 'À jouer',
            'home' => 'Domicile', 'away' => 'Visiteurs', 'kit' => 'Tenue', 'jersey' => 'maillot', 'shorts' => 'short',
            'venue' => 'Salle', 'directions' => 'Itinéraire', 'previous' => 'Rencontre précédente',
            'details' => 'Détails du match', 'standing' => 'Classement',
        ],
        'nl' => [
            'postponed' => 'Uitgesteld', 'cancelled' => 'Afgelast', 'stopped' => 'Gestaakt', 'forfeit' => 'forfait', 'games' => 'Wedstrijden',
            'source' => 'Gegevens awbb.be — niet-officiële app',
            'round' => 'Speeldag', 'gameNo' => 'Wedstrijdnr.', 'result' => 'Uitslag', 'status' => 'Status', 'scheduled' => 'Te spelen',
            'home' => 'Thuis', 'away' => 'Uit', 'kit' => 'Tenue', 'jersey' => 'shirt', 'shorts' => 'broek',
            'venue' => 'Zaal', 'directions' => 'Route', 'previous' => 'Vorige ontmoeting',
            'details' => 'Wedstrijddetails', 'standing' => 'Rangschikking',
        ],
        'en' => [
            'postponed' => 'Postponed', 'cancelled' => 'Cancelled', 'stopped' => 'Stopped', 'forfeit' => 'forfeit', 'games' => 'Games',
            'source' => 'Data from awbb.be — unofficial app',
            'round' => 'Round', 'gameNo' => 'Game no.', 'result' => 'Result', 'status' => 'Status', 'scheduled' => 'To be played',
            'home' => 'Home', 'away' => 'Away', 'kit' => 'Kit', 'jersey' => 'jersey', 'shorts' => 'shorts',
            'venue' => 'Venue', 'directions' => 'Directions', 'previous' => 'Previous meeting',
            'details' => 'Game details', 'standing' => 'Standings',
        ],
    ];

    public static function parseLang(?string $lang): string
    {
        return in_array($lang, ['nl', 'en'], true) ? $lang : 'fr';
    }

    /** @return array<string, string> */
    public static function for(string $lang): array
    {
        return self::ALL[$lang] ?? self::ALL['fr'];
    }
}
