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

  test('the timer offers building groups and durations', async ({ page }) => {
    await loginAs(page, 'member');
    await page.goto('/en/pomodoro');
    await expect(page.getByRole('radiogroup', { name: 'What to build' })).toBeVisible();
    const durations = page.getByRole('radiogroup', { name: 'Duration' });
    await expect(durations).toBeVisible();
    await expect(page.getByText(/Builds: .+ · \d+ min/)).toBeVisible();
  });
});
