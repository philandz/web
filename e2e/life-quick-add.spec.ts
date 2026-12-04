import { expect, test } from '@playwright/test';

import { api, loginAs, tag } from './life-fixture';

/**
 * Adding several transactions to one budget at once (Thêm nhanh) must survive the UI refresh
 * (ADR-0006). Needs the budget, category and entry services behind the gateway; skips without them.
 */
test('quick add saves several transactions in one go', async ({ page }) => {
  test.setTimeout(90_000);
  const s = await loginAs(page, 'owner');
  const name = `Thêm nhanh ${tag()}`;
  const created = await api('owner', 'POST', '/budget/budgets', {
    org_id: s.org_a, name, budget_type: 'standard', currency: 'VND', template_id: '', period_start_day: 1, timezone: 'Asia/Ho_Chi_Minh',
  });
  test.skip(created.status >= 500 || created.status === 404, 'budget service is not running');
  expect(created.status, JSON.stringify(created.body)).toBeLessThan(300);
  const budgetId: string = created.body.id ?? created.body.base?.id ?? created.body.budget?.base?.id;

  await page.goto(`/vi/budgets/${budgetId}?tab=transactions`);
  await page.getByTestId('add-transaction-menu').click();
  await page.getByTestId('open-quick-add').click();
  await expect(page.getByRole('heading', { name: 'Thêm nhanh giao dịch' })).toBeVisible();

  const rows: [string, string][] = [['Phở sáng', '45k'], ['Đổ xăng', '80k'], ['Chợ chiều', '1tr2']];
  for (let i = 0; i < rows.length; i++) {
    if (i > 0) await page.getByRole('button', { name: 'Thêm hàng' }).click();
    await page.getByPlaceholder('VD: Ăn trưa').nth(i).fill(rows[i][0]);
    await page.getByPlaceholder('VD: 50k').nth(i).fill(rows[i][1]);
  }
  await page.getByRole('button', { name: 'Lưu 3 giao dịch' }).click();
  await expect(page.getByText('Đã lưu giao dịch')).toBeVisible();

  const list = await api('owner', 'GET', `/entry/budgets/${budgetId}/entries?page=1&page_size=50`);
  const entries = (list.body.entries ?? list.body.items ?? []) as { description: string; amount: number }[];
  expect(entries.map((e) => [e.description, Number(e.amount)]).sort()).toEqual(
    [['Chợ chiều', 1_200_000], ['Phở sáng', 45_000], ['Đổ xăng', 80_000]].sort(),
  );
});

async function openQuickAdd(page: import('@playwright/test').Page, name: string) {
  const s = await loginAs(page, 'owner');
  const created = await api('owner', 'POST', '/budget/budgets', {
    org_id: s.org_a, name, budget_type: 'standard', currency: 'VND', template_id: '', period_start_day: 1, timezone: 'Asia/Ho_Chi_Minh',
  });
  test.skip(created.status >= 500 || created.status === 404, 'budget service is not running');
  const budgetId: string = created.body.id ?? created.body.base?.id ?? created.body.budget?.base?.id;
  await page.goto(`/vi/budgets/${budgetId}?tab=transactions`);
  await page.getByTestId('add-transaction-menu').click();
  await page.getByTestId('open-quick-add').click();
  await expect(page.getByRole('heading', { name: 'Thêm nhanh giao dịch' })).toBeVisible();
  return budgetId;
}

async function listEntries(budgetId: string) {
  const list = await api('owner', 'GET', `/entry/budgets/${budgetId}/entries?page=1&page_size=50`);
  return (list.body.entries ?? list.body.items ?? []) as { description: string; amount: number }[];
}

/** QA 2026-12-04: the server saved the row but the answer was lost; saving again wrote 45k twice. */
test('saving quick add again after a lost answer does not write the rows twice', async ({ page }) => {
  test.setTimeout(90_000);
  const budgetId = await openQuickAdd(page, `Thêm nhanh mất mạng ${tag()}`);
  await page.getByPlaceholder('VD: Ăn trưa').first().fill('Phở sáng');
  await page.getByPlaceholder('VD: 50k').first().fill('45k');

  let dropped = false;
  await page.route('**/entries/bulk-import', async (route) => {
    if (!dropped) {
      dropped = true;
      await route.fetch(); // the server does the work…
      await route.abort('connectionreset'); // …but the answer never arrives
      return;
    }
    await route.continue();
  });
  await page.getByRole('button', { name: /^Lưu 1 giao dịch/ }).click();
  await expect.poll(() => dropped).toBe(true);
  await expect(page.getByRole('heading', { name: 'Thêm nhanh giao dịch' })).toBeVisible();

  await page.getByRole('button', { name: /^Lưu 1 giao dịch/ }).click();
  await expect(page.getByText('Đã lưu giao dịch')).toBeVisible();
  const entries = await listEntries(budgetId);
  expect(entries.map((e) => [e.description, Number(e.amount)])).toEqual([['Phở sáng', 45_000]]);
});

/** QA 2026-12-04: one row failed on the server, yet the drawer said everything was saved and closed. */
test('quick add keeps a row the server refused, with its reason, and saves the rest', async ({ page }) => {
  test.setTimeout(90_000);
  const budgetId = await openQuickAdd(page, `Thêm nhanh lỗi một hàng ${tag()}`);
  await page.getByPlaceholder('VD: Ăn trưa').nth(0).fill('Phở sáng');
  await page.getByPlaceholder('VD: 50k').nth(0).fill('45k');
  await page.getByRole('button', { name: 'Thêm hàng' }).click();
  // Too long for the server (over 64 KB), so this row alone is refused.
  await page.getByPlaceholder('VD: Ăn trưa').nth(1).fill('x'.repeat(70_000));
  await page.getByPlaceholder('VD: 50k').nth(1).fill('80k');
  await page.getByRole('button', { name: /^Lưu 2 giao dịch/ }).click();

  await expect(page.getByTestId('quick-add-row-error')).toHaveCount(1);
  await expect(page.getByText('Đã lưu giao dịch')).toHaveCount(0);
  // The saved row is gone; the refused one stays first, ready to fix.
  await expect(page.getByPlaceholder('VD: Ăn trưa').first()).toHaveValue(/^x{1000}/);
  await expect(page.getByPlaceholder('VD: Ăn trưa').filter({ hasNotText: '' }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /^Lưu 1 giao dịch/ })).toBeVisible();
  const entries = await listEntries(budgetId);
  expect(entries.map((e) => [e.description, Number(e.amount)])).toEqual([['Phở sáng', 45_000]]);

  // Fix the row and save it: it goes through and the drawer closes.
  await page.getByPlaceholder('VD: Ăn trưa').first().fill('Đổ xăng');
  await expect(page.getByTestId('quick-add-row-error')).toHaveCount(0);
  await page.getByRole('button', { name: /^Lưu 1 giao dịch/ }).click();
  await expect(page.getByText('Đã lưu giao dịch')).toBeVisible();
  expect((await listEntries(budgetId)).length).toBe(2);
});
