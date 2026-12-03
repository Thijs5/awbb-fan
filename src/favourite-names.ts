import type { Club, Game, Id, Side } from "../shared/types";
import { clubSettingsKey, favouriteTeams, settingsFor, teamSettingsKey, type FavouriteTeam } from "./store";

export function clubDisplayName(id: Id | null, official: string, oldId?: Id): string {
  return (id === null ? "" : settingsFor(clubSettingsKey(id)).alias) ||
    (oldId === undefined ? "" : settingsFor(clubSettingsKey(oldId)).alias) || official;
}

export const clubName = (club: Club) => clubDisplayName(club.id, club.name, club.awbbId);

export function teamAlias(teamId: Id, seasonId?: number): string {
  if (seasonId !== undefined) return settingsFor(teamSettingsKey({ teamId, seasonId })).alias;
  // Match and series responses identify teams by ID without including a season.
  let latest: FavouriteTeam | undefined;
  for (const team of favouriteTeams.get()) {
    if (team.teamId === teamId && (!latest || team.seasonId > latest.seasonId)) latest = team;
  }
  return latest ? settingsFor(teamSettingsKey(latest)).alias : "";
}

export function teamDisplayName(
  teamId: Id, official: string, clubId: Id | null, club = "", seasonId?: number, oldClubId?: Id,
): string {
  const alias = teamAlias(teamId, seasonId);
  if (alias) return alias;
  const clubLabel = clubDisplayName(clubId, club, oldClubId);
  // Preserve team categories and squad suffixes when changing the club name.
  return club && clubLabel !== club ? official.replace(club, () => clubLabel) : official;
}

export const sideName = (side: Side) => teamDisplayName(side.teamId, side.team, side.clubId, side.club);

export const matchName = (game: Game) => `${sideName(game.home)} – ${sideName(game.away)}`;
