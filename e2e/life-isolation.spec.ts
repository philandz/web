import { expect, test } from '@playwright/test';
import { api, lifeState, loginAs } from './life-fixture';

test.describe('Life OS: workspaces and modules', () => {
  test("the outsider's workspace shows none of Nhà A's data", async ({ page }) => {
    await loginAs(page, 'outsider');
    await page.goto('/en/tasks');
    await expect(page.getByRole('heading', { name: 'Tasks', exact: true }).first()).toBeVisible();
    await page.getByRole('button', { name: 'Inbox', exact: true }).click();
    await expect(page.getByText('Việc của Nhà B').first()).toBeVisible();
    await expect(page.getByText('Đóng tiền điện')).toHaveCount(0);
    await page.goto('/en/notes');
    await expect(page.getByText('Họp gia đình tháng 12')).toHaveCount(0);
  });

  test('a module switched off shows the off screen', async ({ page }) => {
    const s = lifeState();
    // The notes service caches the switch for up to 30 s, hence the long wait below.
    expect((await api('outsider', 'PATCH', `/identity/organizations/${s.org_b}/modules/notes`, { enabled: false })).status).toBe(200);
    try {
      await loginAs(page, 'outsider');
      await page.goto('/en/notes');
      await expect(page.getByText('The Notes module is off')).toBeVisible({ timeout: 40_000 });
    } finally {
      await api('outsider', 'PATCH', `/identity/organizations/${s.org_b}/modules/notes`, { enabled: true });
    }
  });
});
