import { expect, test } from '@playwright/test';
import { api, loginAs } from './life-fixture';

test.describe('Life OS: Pomodoro', () => {
  test.beforeEach(async () => {
    // Leave no session open from an earlier run.
    const cur = await api('admin', 'GET', '/focus/sessions/current');
    const id = cur.body?.session?.id;
    if (id) await api('admin', 'POST', `/focus/sessions/${id}/cancel`, {});
  });

  test('start, pause, resume, then give up', async ({ page }) => {
    await loginAs(page, 'admin');
    await page.goto('/en/pomodoro');
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Pause' }).first()).toBeVisible();
    await page.getByRole('button', { name: 'Pause' }).first().click();
    await expect(page.getByText('Paused').first()).toBeVisible();
    await page.getByRole('button', { name: 'Resume' }).first().click();
    await expect(page.getByText('Running').first()).toBeVisible();

    // With Focus City on there is no "Done early": only give up.
    await expect(page.getByRole('button', { name: 'Done early' })).toHaveCount(0);
    // One pause per focus session: it's used, so the button is gone.
    await expect(page.getByText('No pause left')).toBeVisible();
    await page.getByRole('button', { name: 'Give up' }).click();
    // Under a minute: "Discard" (no ruin); "Keep going" is the main choice.
    const confirm = page.getByRole('dialog');
    await expect(confirm.getByRole('button', { name: 'Keep going' })).toBeFocused();
    await confirm.getByRole('button', { name: 'Discard' }).click();
    await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeVisible();
  });

  test('the timer survives a reload', async ({ page }) => {
    await loginAs(page, 'admin');
    await page.goto('/en/pomodoro');
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    await expect(page.getByText('Running').first()).toBeVisible();
    await page.reload();
    await expect(page.getByText('Running').first()).toBeVisible();
    const cur = await api('admin', 'GET', '/focus/sessions/current');
    expect(cur.body?.session?.status).toBe('running');
  });
});
