import { expect, test } from '@playwright/test';
import { loginAs } from './life-fixture';

test.describe('Life OS: Focus City', () => {
  test('a new city shows its empty state and a way back to the timer', async ({ page }) => {
    await loginAs(page, 'member');
    await page.goto('/en/pomodoro/city');
    await expect(page.getByRole('heading', { name: 'Your city', exact: true })).toBeVisible();
    await expect(page.getByText('Your city is waiting for its first building')).toBeVisible();
    await page.getByRole('button', { name: 'Start focusing' }).or(page.getByRole('link', { name: 'Start focusing' })).first().click();
    await expect(page).toHaveURL(/\/pomodoro$/);
  });

  test('the timer folds what to build into one line that opens to groups and durations', async ({ page }) => {
    await loginAs(page, 'member');
    await page.goto('/en/pomodoro');
    await expect(page.getByRole('radiogroup', { name: 'What to build' })).toHaveCount(0);
    await page.getByRole('button', { name: /Change/ }).click();
    await expect(page.getByRole('radiogroup', { name: 'What to build' })).toBeVisible();
    await expect(page.getByRole('radiogroup', { name: 'Duration' })).toBeVisible();
    await expect(page.getByText(/Builds: .+ · \d+ min/)).toBeVisible();
  });

  test('the collection lists every building', async ({ page }) => {
    await loginAs(page, 'member');
    await page.goto('/en/pomodoro/city/collection');
    await expect(page.getByRole('heading', { name: 'Collection' })).toBeVisible();
    await expect(page.getByText(/\d+ of 30 collected/)).toBeVisible();
    await expect(page.getByText('Little hut')).toBeVisible();
  });
});
