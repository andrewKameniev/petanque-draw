export const GRAND_ROUND_ROBIN = 'grandRoundRobin';
export const GRAND_ROUND_ROBIN_MAX_SCORE = 13;

export function hasStartedGrandRoundRobin(competition) {
  return (
    competition?.system === GRAND_ROUND_ROBIN && !!(competition.tournamentIsStarted || competition.games?.[0]?.length)
  );
}
