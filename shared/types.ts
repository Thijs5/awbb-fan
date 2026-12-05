// Public shapes served by the backend under /api. Only fields that are safe and
// useful to show are included: the upstream data also carries score-entry PINs,
// bank details, phone numbers etc. which must never leave the backend.

/** AWBB ids are numbers; Basketbal Vlaanderen ids are GUID strings ("BVBL1049"). See ADR 0011. */
export type Id = number | string;

export type GameStatus = "scheduled" | "played" | "postponed" | "stopped" | "cancelled";

export interface Season {
  id: number;
  name: string;
  start: string;
  end: string;
  current: boolean;
}

export interface Organization {
  id: number;
  name: string;
  shortName: string;
}

export interface Club {
  id: Id;
  ref: number | null;
  name: string;
  city: string;
  /** Province of the club's address. */
  province: string;
  /** Where its teams play: the provincial committee ("Liège"), else "National". */
  league: string;
  logo: string | null;
  /** A Flemish club's id in AWBB, which also lists clubs playing national competitions. */
  awbbId?: number;
}

export interface Series {
  id: Id;
  name: string;
  shortName: string;
  competition: string;
  competitionOrder: number;
  divisionOrder: number;
  order: number;
  organizationId: number;
  organization: string;
  hasRanking: boolean;
}

export interface Side {
  teamId: Id;
  /** Short team name, e.g. "CRBB The Runners B". */
  team: string;
  /** Full team name incl. category prefix, e.g. "P3D CRBB The Runners B". */
  teamFull: string;
  clubId: Id | null;
  club: string;
  logo: string | null;
  score: number | null;
  forfeit: boolean;
  /** Kit colours as entered by the club, e.g. "Bleu". */
  jersey: string | null;
  shorts: string | null;
}

export interface Venue {
  id: Id | null;
  name: string;
  city: string;
  /** Filled in from the venue list when known. */
  street?: string;
  zip?: string;
  lat?: number | null;
  lng?: number | null;
}

export interface Game {
  id: Id;
  ref: string;
  date: string; // YYYY-MM-DD, Belgian local date
  time: string | null; // HH:MM, Belgian local time
  status: GameStatus;
  seriesId: Id;
  series: string;
  seriesShort: string;
  round: string | null;
  week: number | null;
  home: Side;
  away: Side;
  venue: Venue;
}

export interface Standing {
  position: number;
  teamId: Id;
  team: string;
  clubId: Id | null;
  logo: string | null;
  played: number;
  wins: number;
  losses: number;
  draws: number;
  forfeits: number;
  pointsFor: number;
  pointsAgainst: number;
  points: number;
  form: ("W" | "L" | "D")[];
}

export type FormByTeam = Partial<Record<Id, Standing["form"]>>;

export interface Meta {
  seasons: Season[];
  organizations: Organization[];
}

export interface ClubDetail {
  seasonId: number;
  club: Club;
  games: Game[];
}

export interface Team {
  id: Id;
  name: string;
  full: string;
  clubId: Id | null;
  club: string;
  logo: string | null;
}

export interface TeamDetail {
  seasonId: number;
  team: Team;
  /** Series this team plays in this season (league first, then cups). */
  series: { id: Id; name: string; shortName: string; games: number; hasRanking?: boolean }[];
  games: Game[];
}

export interface SeriesDetail {
  series: Series;
  standings: Standing[];
  games: Game[];
}
