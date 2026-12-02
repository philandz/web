import { expect, test } from '@playwright/test';
import { api, lifeState, loginAs, tag } from './life-fixture';

test.describe('Life OS: notes', () => {
  test('a new note saves as you type', async ({ page }) => {
    await loginAs(page, 'member');
    await page.goto('/en/notes');
    await page.getByRole('button', { name: 'New note' }).first().click();
    const blank = page.getByRole('menuitem', { name: 'Blank' }).or(page.getByRole('button', { name: 'Blank' }));
    if (await blank.count()) await blank.first().click();
    const title = `Đi chợ ${tag()}`;
    await page.getByLabel('Title').first().fill(title);
    await page.getByRole('textbox', { name: 'Content' }).first().fill('- Rau\n- Thịt');
    // exact: "Unsaved" also contains "saved".
    await expect(page.getByText('Saved', { exact: true })).toBeVisible({ timeout: 10_000 });
    await page.reload();
    await expect(page.getByText(title).first()).toBeVisible();
  });

  test('search finds the family meeting note', async ({ page }) => {
    await loginAs(page, 'member');
    await page.goto('/en/notes');
    await page.getByPlaceholder('Search notes…').fill('sửa mái');
    await expect(page.getByText('Họp gia đình tháng 12').first()).toBeVisible();
    await expect(page.getByText('Nhật ký', { exact: true })).toHaveCount(0);
  });

  test('the member cannot edit the owner note', async ({ page }) => {
    const s = lifeState();
    await loginAs(page, 'member');
    await page.goto(`/en/notes?id=${s.ids.notes[1]}`);
    await expect(page.getByText('Read only').first()).toBeVisible();
    const check = await api('member', 'GET', `/notes/notes/${s.ids.notes[1]}`);
    expect(check.status).toBe(200);
  });
});
