import { expect, test } from '@playwright/test';
import { createTournamentRecord } from '../src/services/tournament-record.js';
import { cleanupOwnedTournament, createFixtureId, seedOwnedTournament } from './firebase-fixtures.js';
import { dismissModals, login } from './helpers.js';

test('Grand Round Robin publishes out-of-order results without advancing a round', async ({ page, context }) => {
  const tournamentId = createFixtureId();
  const name = `Grand Round Robin ${tournamentId}`;
  const teams = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo'].map((title) => ({ title }));
  await context.addInitScript(() => localStorage.setItem('petanqueDrawLang', 'en'));

  try {
    const fixture = await seedOwnedTournament(tournamentId, createTournamentRecord({ name, teams }));
    await login(page);
    await page.goto(`/#/?t=${tournamentId}`);
    await expect(page.getByTestId('tournament-name-row')).toContainText(name);
    await dismissModals(page);
    await page.getByTestId('radio-system-grand-round-robin').check();
    await page.getByRole('button', { name: 'Generate matches' }).click();

    const adminCards = page.getByTestId('public-game-card');
    await expect(adminCards).toHaveCount(10);
    await expect(page.getByRole('tab', { name: 'Matches' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('btn-finish-round')).toHaveCount(0);

    const publicPage = await context.newPage();
    await publicPage.goto(`/#/tournament?ref=${fixture.ref}`);
    const publicCards = publicPage.getByTestId('public-game-card');
    await expect(publicCards).toHaveCount(10);
    await expect(publicCards.last().getByRole('button')).toHaveCount(0);

    const participant = page.getByRole('combobox', { name: 'Participant', exact: true });
    const opponent = page.getByRole('combobox', { name: 'Opponent', exact: true });
    await expect(opponent).toBeDisabled();
    await participant.selectOption('Echo');
    await expect(opponent.locator('option[value="Echo"]')).toHaveCount(0);
    await opponent.selectOption('Delta');
    await expect(adminCards).toHaveCount(1);
    await page.setViewportSize({ width: 390, height: 844 });
    const header = page.getByTestId('tournament-name-row');
    const title = await header.locator('strong').boundingBox();
    const subtitle = await header.getByText('Grand Round Robin', { exact: true }).boundingBox();
    expect(subtitle.y).toBeGreaterThanOrEqual(title.y + title.height);

    await adminCards.getByRole('button', { name: /Enter score/ }).click();
    const scoreDialog = page.locator('.modal').filter({ has: page.getByRole('heading', { name: 'Enter score' }) });
    await expect(scoreDialog.getByRole('button')).toHaveCount(3);
    await expect(scoreDialog.getByRole('button', { name: 'Save', exact: true })).toBeInViewport();
    await page.getByRole('spinbutton', { name: 'Delta' }).fill('13');
    await page.getByRole('spinbutton', { name: 'Echo' }).fill('0');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(publicCards.last()).toContainText('13 : 0');
    await participant.selectOption('');
    await expect(adminCards.first()).toContainText('Enter score');

    await publicPage.reload();
    await expect(publicCards.last()).toContainText('13 : 0');
    await publicPage.locator('#tab-ranking').click();
    await expect(publicPage.locator('#table-ranking tbody tr').first()).toContainText('Delta');
    await publicPage.setViewportSize({ width: 390, height: 844 });
    await publicPage.getByRole('button', { name: 'Full', exact: true }).click();
    const matrix = publicPage.getByRole('region', { name: 'Full', exact: true });
    await expect(matrix.getByRole('columnheader', { name: 'Echo', exact: true })).toBeVisible();
    await expect(matrix.getByRole('row').filter({ hasText: 'Delta' }).filter({ hasText: '13 : 0' })).toHaveCount(1);
    await publicPage.getByRole('button', { name: 'Compact', exact: true }).click();
    await expect(publicPage.locator('#table-ranking')).toBeVisible();
  } finally {
    await cleanupOwnedTournament(tournamentId);
  }
});
