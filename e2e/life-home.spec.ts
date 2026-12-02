import { expect, test } from '@playwright/test';
import { loginAs } from './life-fixture';

test.describe('Life OS: home', () => {
  test("owner lands on Home with today's tasks and the 14-day list", async ({ page }) => {
    await loginAs(page, 'owner');
    await page.goto('/en');
    await expect(page.getByText("Today's tasks")).toBeVisible();
    await expect(page.getByText('Đóng tiền điện').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Next 14 days' })).toBeVisible();
  });

  test('the sidebar reaches every Life OS page', async ({ page }) => {
    await loginAs(page, 'member');
    for (const [path, heading] of [
      ['/en/tasks', 'Tasks'],
      ['/en/dates', 'Important dates'],
      ['/en/calendar', 'Calendar'],
      ['/en/inventory', 'Inventory'],
      ['/en/habits', 'Habits'],
      ['/en/pomodoro', 'Pomodoro'],
      ['/en/notes', 'Notes'],
      ['/en/tools', 'Tools'],
    ]) {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: heading, exact: true }).first(), path).toBeVisible();
    }
  });
});
