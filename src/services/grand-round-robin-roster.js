import { drawGrandRoundRobinMatches } from './draw';
import { normalizePortalTeam } from './team-replacement';
import { hasStartedGrandRoundRobin } from './tournament-systems';

export function canRefreshGrandRoundRobinRoster(competition) {
  return hasStartedGrandRoundRobin(competition) && !competition.tournamentIsFinished;
}

export function nextGrandRoundRobinRevision(record, prefix) {
  return {
    version: (record.portalRosterRevision?.version ?? 0) + 1,
    operation: globalThis.crypto.randomUUID(),
    competition: prefix.slice(0, -1) || 'legacy',
  };
}

export function planGrandRoundRobinRoster({ teams = [], games }, portalTeams) {
  const importedTeams = portalTeams.map(normalizePortalTeam);
  const portalId = (team) => String(team.portalTeamId ?? '').trim();
  const importedIds = new Set(importedTeams.map(portalId));
  const removedTeams = teams.filter((team) => portalId(team) && !importedIds.has(portalId(team)));
  const removedTitles = new Set(removedTeams.map((team) => team.title));
  const remainingTeams = teams.filter((team) => !removedTitles.has(team.title));
  const titles = new Set(remainingTeams.map((team) => team.title.trim().toLowerCase()));
  const portalIds = new Set(remainingTeams.map(portalId));
  const newTeams = [];
  for (const team of importedTeams) {
    const title = team.title.toLowerCase();
    const id = portalId(team);
    if (titles.has(title) || portalIds.has(id)) continue;
    newTeams.push(team);
    titles.add(title);
    portalIds.add(id);
  }

  const remainingMatches = [];
  const removedResults = [];
  for (const match of games?.[0] || []) {
    if (!removedTitles.has(match.team_1) && !removedTitles.has(match.team_2)) {
      remainingMatches.push(match);
    } else if (
      match.status === 'finished' ||
      [match.team_1_score, match.team_2_score].some((score) => score != null && score !== '')
    ) {
      removedResults.push(match);
    }
  }

  const nextTeams = [...remainingTeams, ...newTeams];
  const newMatches = newTeams.length ? drawGrandRoundRobinMatches(nextTeams, remainingTeams.length) : [];
  return {
    newTeams,
    newMatches,
    removedTeams,
    removedResults,
    nextTeams,
    nextMatches: [...remainingMatches, ...newMatches],
  };
}
