import { drawGrandRoundRobinMatches } from './draw';
import { normalizePortalTeam } from './team-replacement';
import { GRAND_ROUND_ROBIN } from './tournament-systems';

export function canRefreshGrandRoundRobinRoster(competition) {
  return (
    competition?.system === GRAND_ROUND_ROBIN && !competition.tournamentIsFinished && !!competition.games?.[0]?.length
  );
}

export function planGrandRoundRobinRosterAppend(teams, portalTeams) {
  const titles = new Set(teams.map((team) => team.title.trim().toLowerCase()));
  const portalIds = new Set(teams.map((team) => String(team.portalTeamId ?? '').trim()));
  const newTeams = [];
  for (const portalTeam of portalTeams) {
    const team = normalizePortalTeam(portalTeam);
    const title = team.title.toLowerCase();
    const id = String(team.portalTeamId).trim();
    if (titles.has(title) || portalIds.has(id)) continue;
    newTeams.push(team);
    titles.add(title);
    portalIds.add(id);
  }

  return {
    newTeams,
    newMatches: newTeams.length ? drawGrandRoundRobinMatches([...teams, ...newTeams], teams.length) : [],
  };
}
