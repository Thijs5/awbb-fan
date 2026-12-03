import type { Club, Game, Id, Side, Standing } from "../../shared/types";

// Stable examples for the component gallery. Links use ids from the test fixtures.
export const runners: Club = {
  id: 1223,
  ref: 5,
  name: "CRBB The Runners",
  city: "Forest",
  province: "Bxl-BW",
  league: "Bxl-BW",
  logo: "/img/uploads/club1223/club_ref_5.png",
};
export const auderghem: Club = {
  id: 1282,
  ref: 697,
  name: "RBC Auderghem",
  city: "Auderghem",
  province: "Bxl-BW",
  league: "Bxl-BW",
  logo: "/img/uploads/club1282/rbc-auderghem.png",
};
export const seriesId = 6291;

function side(club: Club, teamId: Id, team: string, score: number | null): Side {
  return {
    teamId,
    team,
    teamFull: `P3D ${team}`,
    clubId: club.id,
    club: club.name,
    logo: club.logo,
    score,
    forfeit: false,
    jersey: "Bleu",
    shorts: "Blanc",
  };
}

const baseMatch: Game = {
  id: 470350,
  ref: "",
  date: "2026-10-24",
  time: "17:00",
  status: "played",
  seriesId,
  series: "P3 Dames A",
  seriesShort: "P3D A",
  round: null,
  week: null,
  home: side(auderghem, 50640, "RBC Auderghem", 40),
  away: side(runners, 51626, "CRBB The Runners B", 47),
  venue: { id: null, name: "Centre Sportif d’Auderghem", city: "Auderghem" },
};
const upcomingMatch: Game = {
  ...baseMatch,
  id: 470386,
  date: "2027-01-23",
  time: "18:30",
  status: "scheduled",
  home: { ...baseMatch.away, score: null },
  away: { ...baseMatch.home, score: null },
  venue: { id: null, name: "Lycée Intégral Roger Lallemand", city: "Saint-Gilles" },
};
export const games: Game[] = [
  baseMatch,
  upcomingMatch,
  {
    ...baseMatch,
    id: 470357,
    date: "2027-03-27",
    status: "postponed", // Simulated to show the warning state.
    home: upcomingMatch.away,
    away: upcomingMatch.home,
  },
];

export const standings: Standing[] = [baseMatch.away, baseMatch.home].map((team, i) => ({
  position: i + 1,
  teamId: team.teamId,
  team: team.team,
  clubId: team.clubId,
  logo: team.logo,
  played: 6,
  wins: 5 - i,
  losses: 1 + i,
  draws: 0,
  forfeits: 0,
  pointsFor: 330 - i * 20,
  pointsAgainst: 300,
  points: 16 - i * 2,
  form: i === 0 ? ["W", "W", "L", "W", "W"] : ["W", "W", "L", "W", "L"],
}));
