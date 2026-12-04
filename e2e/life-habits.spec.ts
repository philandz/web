import { expect, test } from '@playwright/test';
import { api, lifeState, loginAs, tag } from './life-fixture';

test.describe('Life OS: habits', () => {
  test('a new habit can be marked done today and unmarked', async ({ page }) => {
    const s = lifeState();
    const name = `Đi bộ ${tag()}`;
    expect((await api('member', 'POST', `/focus/orgs/${s.org_a}/habits`, { name, kind: 'check' })).status).toBe(200);
    await loginAs(page, 'member');
    await page.goto('/en/habits');
    const card = page.locator('div', { has: page.getByText(name, { exact: true }) })
      // Match either label: the button flips between them, and the card must stay the same one.
      .filter({ has: page.getByRole('button', { name: /^(Mark done|Unmark) today$/ }) })
      .last();
    await card.getByRole('button', { name: 'Mark done today' }).click();
    await expect(card.getByRole('button', { name: 'Unmark today' })).toBeVisible();
    await card.getByRole('button', { name: 'Unmark today' }).click();
    await expect(card.getByRole('button', { name: 'Mark done today' })).toBeVisible();
  });

  test("the owner's reading habit shows its streak to everyone", async ({ page }) => {
    await loginAs(page, 'member');
    await page.goto('/en/habits');
    await page.getByRole('button', { name: 'Everyone', exact: true }).click();
    await expect(page.getByText('Đọc sách').first()).toBeVisible();
  });
});
