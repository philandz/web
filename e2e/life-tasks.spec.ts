import { expect, test } from '@playwright/test';
import { api, lifeState, loginAs, tag, ymd } from './life-fixture';

test.describe('Life OS: tasks', () => {
  test('quick add, then tick it done', async ({ page }) => {
    await loginAs(page, 'member');
    await page.goto('/en/tasks');
    const title = `Mua gạo ${tag()}`;
    const box = page.getByLabel('Add a task… (Enter to save)');
    await box.fill(title);
    await box.press('Enter');
    const check = page.getByRole('checkbox', { name: title });
    await expect(check).toBeVisible();
    await check.click();
    await expect(page.getByText(`Done: “${title}”.`)).toBeVisible();
  });

  test('ticking a weekly task opens the next one', async ({ page }) => {
    const s = lifeState();
    const title = `Tưới cây ${tag()}`;
    const r = await api('owner', 'POST', `/planner/orgs/${s.org_a}/tasks`, { title, due_date: ymd(0), repeat: 'FREQ=WEEKLY;INTERVAL=1' });
    expect(r.status).toBe(200);
    await loginAs(page, 'owner');
    await page.goto('/en/tasks');
    await page.getByRole('checkbox', { name: title }).first().click();
    await expect(page.getByText(/Next one opened for/)).toBeVisible();
  });

  test('a task the owner assigns to the member shows for the member', async ({ page }) => {
    const s = lifeState();
    const title = `Gọi thợ ${tag()}`;
    const r = await api('owner', 'POST', `/planner/orgs/${s.org_a}/tasks`, {
      title,
      due_date: ymd(2),
      assignee_user_id: s.users.member.user_id,
    });
    expect(r.status).toBe(200);
    await loginAs(page, 'member');
    await page.goto('/en/tasks');
    await page.getByRole('button', { name: 'Upcoming', exact: true }).click();
    await expect(page.getByRole('checkbox', { name: title })).toBeVisible();
  });
});
