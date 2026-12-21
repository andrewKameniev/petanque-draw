// @vitest-environment jsdom

import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { get, onValue, update } from 'firebase/database';
import Tournament from '@/components/Tournament.vue';
import GrandRoundRobinMatches from '@/components/partials/GrandRoundRobinMatches.vue';
import { getTeamsRanking, getTournamentRanking } from '@/helpers';
import { createTournamentData } from '@/services/tournament-record';
import { fetchPortalTournament } from '@/services/portal';
import { GRAND_ROUND_ROBIN } from '@/services/tournament-systems';
import { useMainStore } from '@/stores/main';

vi.mock('@/firebase', () => ({ database: {} }));
vi.mock('@/services/portal', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchPortalTournament: vi.fn(),
}));
vi.mock('firebase/database', () => ({
  getDatabase: vi.fn(),
  ref: vi.fn((_database, path) => path),
  onValue: vi.fn(() => vi.fn()),
  get: vi.fn(),
  set: vi.fn().mockResolvedValue(undefined),
  remove: vi.fn().mockResolvedValue(undefined),
  update: vi.fn().mockResolvedValue(undefined),
}));

const teams = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo'].map((title) => ({ title }));
const global = {
  mocks: { $t: (key) => key, $i18n: { locale: 'en' } },
  stubs: { TeamsList: true, RemoteToolbar: true, Teleport: true },
};

describe('Grand Round Robin', () => {
  let store;
  let pinia;

  beforeEach(() => {
    vi.clearAllMocks();
    pinia = createPinia();
    setActivePinia(pinia);
    store = useMainStore();
    store.user = { uid: 'owner' };
    store.currentTournamentIndex = 'league';
    store.tournaments.league = {
      name: 'Monthly League',
      main: createTournamentData({ teams, preferences: { maxScore: 21 } }),
    };
    get.mockImplementation(async () => ({ val: () => JSON.parse(JSON.stringify(store.currentTournament)) }));
  });

  it('generates all matches and saves and corrects scores out of order through the editor', async () => {
    const wrapper = mount(Tournament, { global: { ...global, plugins: [pinia] } });
    await wrapper.get('.setup-card__collapse-toggle').trigger('click');
    const setup = wrapper.get('.setup-card--system');
    expect(setup.text()).toContain('teams.useTeamRating');
    expect(wrapper.find('.add-team-card__checkbox').exists()).toBe(true);
    expect(setup.text()).toContain('modals.maxScore');
    await wrapper.get('[data-testid="radio-system-grand-round-robin"]').setValue(true);
    expect(setup.text()).not.toContain('teams.useTeamRating');
    expect(wrapper.find('.add-team-card__checkbox').exists()).toBe(false);
    expect(setup.text()).not.toContain('modals.maxScore');
    const generate = wrapper.get('[data-testid="btn-draw-first-round"]');
    expect(generate.text()).toContain('grandRoundRobin.start');
    await generate.trigger('click');

    const cards = () => wrapper.findAll('[data-testid="public-game-card"]');
    await vi.waitFor(() => expect(cards()).toHaveLength(10));
    const tournament = store.activeTournament;
    const matches = tournament.games[0];
    expect(tournament).toMatchObject({ system: GRAND_ROUND_ROBIN, tournamentIsStarted: true, roundIsActive: false });
    expect(tournament.preferences.maxScore).toBe(13);
    expect(tournament.games).toHaveLength(1);
    expect(new Set(matches.map(({ team_1, team_2 }) => [team_1, team_2].sort().join('/'))).size).toBe(10);
    expect(matches.every(({ team_1, team_2 }) => team_1 !== team_2 && team_2 !== 'Technical')).toBe(true);
    expect(wrapper.find('.match-lane-left').exists()).toBe(false);
    expect(wrapper.find('[data-testid="btn-finish-round"]').exists()).toBe(false);

    const participant = wrapper.get('select[name="participant"]');
    const opponent = wrapper.get('select[name="opponent"]');
    expect(opponent.element.disabled).toBe(true);
    await participant.setValue('Echo');
    expect(cards()).toHaveLength(4);
    expect(opponent.element.disabled).toBe(false);
    await opponent.setValue('Delta');
    expect(cards()).toHaveLength(1);
    await cards()[0].get('button').trigger('click');
    const inputs = () => wrapper.findAll('.edit-result input');
    await vi.waitFor(() => expect(inputs()).toHaveLength(2));
    expect(inputs().map((input) => input.attributes('max'))).toEqual(['13', '13']);
    const save = () => wrapper.get('.edit-result__btn--save').trigger('click');
    await inputs()[0].setValue('13');
    await save();
    expect(wrapper.get('.edit-result__error').text()).toBe('games.resultsError');
    expect(matches[9].status).toBe('not_started');
    await inputs()[1].setValue('0');
    await save();
    await flushPromises();
    expect(matches[9]).toMatchObject({ winner: 'Delta', team_2_score: 0, status: 'finished' });
    expect(matches[0].status).toBe('not_started');
    expect(update.mock.lastCall[1]).toMatchObject({
      'owner/tournaments/league/main/games/0/9': { status: 'finished', winner: 'Delta' },
      'publicTournaments/owner/league/record/main/games/0/9': { status: 'finished', winner: 'Delta' },
    });
    expect(getTeamsRanking(tournament, 1)[0]).toMatchObject({ title: 'Delta', wins: 1, gamesPlayed: 1 });

    await cards().at(-1).get('button').trigger('click');
    await inputs()[0].setValue('7');
    await inputs()[1].setValue('13');
    await save();
    await flushPromises();
    expect(getTeamsRanking(tournament, 1)[0]).toMatchObject({ title: 'Echo', wins: 1 });

    await wrapper.get('[data-testid="btn-finish-tournament"]').trigger('click');
    await wrapper.get('[data-testid="btn-confirm-finish"]').trigger('click');
    expect(tournament.tournamentIsFinished).toBe(true);
    expect(cards().at(-1).find('button').exists()).toBe(false);
    expect(getTournamentRanking(tournament, getTeamsRanking(tournament, 1))[0]).toMatchObject({
      place: 1,
      title: 'Echo',
    });
    await wrapper.get('[data-testid="btn-revert-last-round"]').trigger('click');
    await wrapper.get('[data-testid="btn-confirm-revert-round"]').trigger('click');
    expect(matches[9]).toMatchObject({ winner: 'Echo', status: 'finished' });
    expect(tournament.roundIsActive).toBe(false);
    expect(cards().at(-1).find('button').exists()).toBe(true);
    wrapper.unmount();
    expect(onValue).toHaveBeenCalled();
    onValue.mock.results.forEach(({ value: unsubscribe }) => expect(unsubscribe).toHaveBeenCalledTimes(1));
  });

  it('offers tournament actions without round controls when an old round flag is present', async () => {
    const game = { team_1: 'Alpha', team_2: 'Bravo', team_1_score: 13, team_2_score: 7, status: 'finished' };
    store.currentTournament.main = createTournamentData({
      teams,
      system: GRAND_ROUND_ROBIN,
      games: [[game]],
      roundIsActive: true,
      cadrage: [{ team_1: 'Charlie', team_2: 'Delta' }],
      preferences: { isTestTournament: true },
    });

    const wrapper = mount(Tournament, { global: { ...global, plugins: [pinia] } });
    const actions = wrapper.get('.bottom-actions');
    expect(actions.text()).not.toContain('setup.redraw');
    expect(actions.text()).not.toContain('games.restoreRound');
    expect(actions.text()).not.toContain('setup.autoFillScores');
    expect(actions.find('[data-testid="btn-preferences"]').exists()).toBe(false);

    await actions.get('[data-testid="btn-finish-tournament"]').trigger('click');
    await wrapper.get('[data-testid="btn-confirm-finish"]').trigger('click');
    const reopen = actions.get('[data-testid="btn-revert-last-round"]');
    expect(reopen.text()).toContain('grandRoundRobin.reopen');
    await reopen.trigger('click');
    await wrapper.get('[data-testid="btn-confirm-revert-round"]').trigger('click');
    expect(store.activeTournament.tournamentIsFinished).toBe(false);
    expect(store.activeTournament.games[0][0]).toEqual(game);
    wrapper.unmount();
  });

  it('adds late Portal registrations and leaves every existing fixture and score in place', async () => {
    store.activeTournament.teams[0].portalTeamId = 1;
    store.selectGrandRoundRobin();
    await store.startGrandRoundRobin();
    await store.saveGrandRoundRobinResult(0, { score1: 13, score2: 7 });
    const previousMatches = JSON.parse(JSON.stringify(store.activeTournament.games[0]));
    const snapshot = () => ({ val: () => JSON.parse(JSON.stringify(store.currentTournament)) });
    get.mockImplementation(async () => snapshot());
    fetchPortalTournament.mockResolvedValue({
      teams: [
        { id: '1', name: 'Renamed Alpha' },
        { id: 2, name: ' bravo ' },
        { id: 6, name: 'Foxtrot', players: [{ id: 60, surname: 'Foxtrot' }], power: '14' },
        { id: '6', name: 'Duplicate Foxtrot' },
        { id: 7, name: 'Golf' },
      ],
    });
    const wrapper = mount(Tournament, { global: { ...global, plugins: [pinia] } });
    await wrapper.get('#tab-teams').trigger('click');
    const portalPanel = wrapper.get('[data-testid="team-replacement-panel"]');
    expect(portalPanel.text()).toContain('grandRoundRobin.refreshPortalRosterHint');
    expect(portalPanel.get('[data-testid="team-replacement-open"]').text()).toBe('teams.replaceTeam');
    await portalPanel.get('input[pattern]').setValue('42');
    await portalPanel.get('form').trigger('submit');
    await flushPromises();

    expect(fetchPortalTournament).toHaveBeenCalledWith('42');
    expect(store.currentTournament.portalIdTournament).toBe('42');
    expect(store.activeTournament.teams.slice(5)).toMatchObject([
      { title: 'Foxtrot', portalTeamId: 6, rating: 14, players: [{ surname: 'Foxtrot' }] },
      { title: 'Golf', portalTeamId: 7 },
    ]);
    const matches = store.activeTournament.games[0];
    expect(matches).toHaveLength(21);
    expect(matches.slice(0, 10)).toEqual(previousMatches);
    expect(new Set(matches.map(({ team_1, team_2 }) => [team_1, team_2].sort().join('/'))).size).toBe(21);
    expect(matches.at(-1)).toMatchObject({ team_1: 'Foxtrot', team_2: 'Golf', status: 'not_started' });
    const updates = update.mock.lastCall[1];
    expect(updates).toMatchObject({
      'owner/tournaments/league/main/teams/5': { title: 'Foxtrot' },
      'publicTournaments/owner/league/record/main/teams/5': { title: 'Foxtrot' },
      'owner/tournaments/league/main/games/0/10': { status: 'not_started' },
      'publicTournaments/owner/league/record/main/games/0/20': { team_1: 'Foxtrot', team_2: 'Golf' },
      'owner/tournaments/league/portalRosterRevision': { version: 1 },
    });
    expect(Object.keys(updates).some((path) => path.endsWith('/games/0/0'))).toBe(false);
    expect(
      Object.keys(updates).some(
        (path) => path.startsWith('publicTournaments') && path.includes('portalRosterRevision'),
      ),
    ).toBe(false);
    const writeCount = update.mock.calls.length;
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(wrapper.find('form input[pattern]').exists()).toBe(false);
    expect(update.mock.calls).toHaveLength(writeCount);
    expect(matches).toHaveLength(21);
    wrapper.unmount();
  });

  it('lists removed participants and their results, then removes them only after confirmation', async () => {
    store.currentTournament.portalIdTournament = '42';
    store.activeTournament.teams.slice(0, 3).forEach((team, index) => {
      team.portalTeamId = index + 1;
    });
    store.selectGrandRoundRobin();
    await store.startGrandRoundRobin();
    await store.saveGrandRoundRobinResult(0, { score1: 13, score2: 0 });
    await store.saveGrandRoundRobinResult(8, { score1: 13, score2: 5 });
    update.mockClear();
    fetchPortalTournament.mockResolvedValue({
      teams: [
        { id: '3', name: 'Renamed Charlie' },
        { id: 6, name: 'Foxtrot' },
      ],
    });

    const wrapper = mount(Tournament, { global: { ...global, plugins: [pinia] } });
    await wrapper.get('#tab-teams').trigger('click');
    const refresh = async () => {
      await wrapper.get('form').trigger('submit');
      await flushPromises();
    };
    await refresh();
    const dialog = wrapper.get('.confirm-dialog');
    expect(dialog.text()).toContain('Alpha');
    expect(dialog.text()).toContain('Bravo');
    expect(dialog.text()).toMatch(/13\s*[–-]\s*0/);
    expect(update).not.toHaveBeenCalled();
    expect(store.activeTournament.teams).toHaveLength(5);
    await dialog.get('.confirm-dialog__btn--cancel').trigger('click');
    await flushPromises();
    expect(update).not.toHaveBeenCalled();

    await refresh();
    await wrapper.get('[data-testid="btn-confirm-portal-roster-removal"]').trigger('click');
    await flushPromises();
    const {
      teams: remainingTeams,
      games: [remainingMatches],
    } = store.activeTournament;
    expect(remainingTeams.map(({ title }) => title)).toEqual(['Charlie', 'Delta', 'Echo', 'Foxtrot']);
    expect(remainingMatches).toHaveLength(6);
    expect(remainingMatches).toContainEqual(
      expect.objectContaining({
        team_1: 'Charlie',
        team_2: 'Echo',
        team_1_score: 13,
        team_2_score: 5,
        status: 'finished',
      }),
    );
    expect(
      remainingMatches.every(({ team_1, team_2 }) =>
        [team_1, team_2].every((title) => remainingTeams.some((team) => team.title === title)),
      ),
    ).toBe(true);
    expect(update.mock.lastCall[1]).toMatchObject({
      'owner/tournaments/league/main/teams': remainingTeams,
      'publicTournaments/owner/league/record/main/games/0': remainingMatches,
    });
    wrapper.unmount();
  });

  it('asks before removing unscored registrations and lets an empty tournament refresh again', async () => {
    store.currentTournament.portalIdTournament = '42';
    store.activeTournament.teams.forEach((team, index) => {
      team.portalTeamId = index + 1;
    });
    store.selectGrandRoundRobin();
    await store.startGrandRoundRobin();
    fetchPortalTournament.mockResolvedValue({ teams: [] });

    const wrapper = mount(Tournament, { global: { ...global, plugins: [pinia] } });
    await wrapper.get('#tab-teams').trigger('click');
    const refresh = async () => {
      await wrapper.get('form').trigger('submit');
      await flushPromises();
    };
    await refresh();
    const dialog = wrapper.get('.confirm-dialog');
    expect(dialog.findAll('li').map((item) => item.text())).toEqual(['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo']);
    expect(dialog.text()).not.toContain('grandRoundRobin.portalRosterResultsRemoved');
    expect(store.activeTournament.teams).toHaveLength(5);
    await dialog.get('[data-testid="btn-confirm-portal-roster-removal"]').trigger('click');
    await flushPromises();
    expect(store.activeTournament).toMatchObject({ teams: [], games: [], tournamentIsStarted: true });
    expect(update.mock.lastCall[1]).toMatchObject({
      'owner/tournaments/league/main/teams': null,
      'owner/tournaments/league/main/games/0': null,
      'publicTournaments/owner/league/record/main/teams': null,
      'publicTournaments/owner/league/record/main/games/0': null,
    });
    fetchPortalTournament.mockResolvedValue({
      teams: [
        { id: 7, name: 'Golf' },
        { id: 8, name: 'Hotel' },
      ],
    });
    await refresh();
    expect(store.activeTournament.games[0]).toMatchObject([{ team_1: 'Golf', team_2: 'Hotel' }]);
    wrapper.unmount();
  });

  it('lists captains in Ukrainian alphabetical order and clears the opponent when the first team changes', async () => {
    const rosters = [
      {
        title: 'Team A',
        players: [
          { surname: 'Їжак', name: 'Олег' },
          { surname: 'Абрам', name: 'Павло' },
        ],
      },
      {
        title: 'Team B',
        players: [
          { surname: 'Ґудзь', name: 'Іван' },
          { surname: 'Демчук', name: 'Іван' },
          { surname: 'Петрик', name: 'Анна' },
        ],
      },
      {
        title: 'Team C',
        players: [
          { surname: 'Гончар', name: 'Анна' },
          { surname: 'Лис', name: 'Олена' },
        ],
      },
    ];
    store.activeTournament.teams = rosters;
    store.selectGrandRoundRobin();
    await store.startGrandRoundRobin();
    const wrapper = mount(GrandRoundRobinMatches, {
      props: { tournament: store.activeTournament },
      global: { ...global, mocks: { ...global.mocks, $i18n: { locale: 'ua' } } },
    });
    const participant = wrapper.get('select[name="participant"]');
    const opponent = wrapper.get('select[name="opponent"]');
    const labels = (select) =>
      select
        .findAll('option')
        .slice(1)
        .map((option) => option.text());

    expect(labels(participant)).toEqual(['Гончар Анна', 'Ґудзь Іван', 'Їжак Олег']);
    await participant.setValue('Team B');
    expect(labels(opponent)).toEqual(['Гончар Анна', 'Їжак Олег']);
    await opponent.setValue('Team C');
    const cards = () => wrapper.findAll('[data-testid="public-game-card"]');
    expect(cards()).toHaveLength(1);
    expect(cards()[0].text()).toContain('Team C');

    await participant.setValue('Team C');
    expect(opponent.element.value).toBe('');
    expect(cards()).toHaveLength(2);
    await participant.setValue('');
    expect(opponent.element.disabled).toBe(true);
    expect(cards()).toHaveLength(3);
    wrapper.unmount();
  });

  it('allows a shared scorer to save a result and keeps the spectator list read-only', async () => {
    store.selectGrandRoundRobin();
    await store.startGrandRoundRobin();
    store.activeTournament.preferences.maxScore = 21;
    store.user = { uid: 'scorer' };
    store.currentTournament._ownerUid = 'owner';
    store.userTournamentMap.league = { role: 'scorer', ownerUid: 'owner' };

    await expect(store.saveGrandRoundRobinResult(9, { score1: 14, score2: 7 })).resolves.toBe(false);
    await expect(store.saveGrandRoundRobinResult(9, { score1: 13, score2: 7 })).resolves.toBe(true);
    const wrapper = mount(GrandRoundRobinMatches, { props: { tournament: store.activeTournament }, global });
    const cards = wrapper.findAll('[data-testid="public-game-card"]');
    expect(cards).toHaveLength(10);
    expect(cards.at(-1).text()).toContain('13 : 7');
    expect(wrapper.find('button').exists()).toBe(false);
    wrapper.unmount();
  });
});
