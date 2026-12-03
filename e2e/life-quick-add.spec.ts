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
