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
  /**
   * QA 2026-12-04: switching notes while the autosave was still on its way sent the last save with
   * the old version; the server answered 409, nothing said so, and the last words were gone.
   */
  test('switching notes during a slow autosave keeps the last words', async ({ page }) => {
    test.setTimeout(60_000);
    const s = lifeState();
    const mk = async (title: string) => {
      const r = await api('member', 'POST', `/notes/orgs/${s.org_a}/notes`, { title, body: '', tags: [], links: [] });
      expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
      return r.body.id as string;
    };
    const a = await mk(`Ghi chú A ${tag()}`);
    const titleB = `Ghi chú B ${tag()}`;
    await mk(titleB);
    await loginAs(page, 'member');

    let held = 0;
    await page.route(`**/api/notes/notes/${a}`, async (route) => {
      if (route.request().method() === 'PUT' && held === 0) {
        held++;
        await new Promise((r) => setTimeout(r, 1500));
      }
      await route.continue();
    });
    await page.goto(`/en/notes?id=${a}`);
    const content = page.getByRole('textbox', { name: 'Content' }).first();
    await content.fill('một');
    await expect.poll(() => held, { timeout: 10_000 }).toBe(1); // the first save is on its way, slowly
    await content.fill('một hai ba');
    await page.getByText(titleB).first().click(); // switch in the app, before the next autosave
    await expect(page.getByLabel('Title').first()).toHaveValue(titleB);

    await expect
      .poll(async () => (await api('member', 'GET', `/notes/notes/${a}`)).body.body, { timeout: 10_000 })
      .toBe('một hai ba');
  });
});
