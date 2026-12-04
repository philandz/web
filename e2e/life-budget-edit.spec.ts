import { expect, test } from '@playwright/test';

import { api, lifeState, loginAs, tag } from './life-fixture';

/** QA 2026-12-04 (budget CRUD): edits that the server took but the screen did not show. */

async function newBudget(type: string, name: string) {
  const s = lifeState();
  const r = await api('owner', 'POST', '/budget/budgets', {
    org_id: s.org_a, name, budget_type: type, currency: 'VND', template_id: '',
  });
  expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
  return (r.body.budget?.base?.id ?? r.body.base?.id ?? r.body.id) as string;
}

test('editing a savings deposit saves the new principal and says so', async ({ page }) => {
  test.setTimeout(60_000);
  await loginAs(page, 'owner');
  const budgetId = await newBudget('invest', `Đầu tư ${tag()}`);
  const asset = `Sổ ACB ${tag()}`;
  const made = await api('owner', 'POST', `/budget/budgets/${budgetId}/invest/assets`, {
    asset_type: 'savings_deposit', name: asset, principal: 10_000_000, annual_rate: 0.05,
    interest_type: 'simple', start_date: '2026-01-01', bank_name: 'ACB',
  });
  expect(made.status, JSON.stringify(made.body)).toBeLessThan(300);

  await page.goto(`/vi/budgets/${budgetId}`);
  await page.getByRole('button', { name: `Thao tác với ${asset}` }).click();
  await page.getByTestId('edit-asset-btn').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByPlaceholder('50000000').fill('12000000');
  await dialog.getByPlaceholder('ACB, Techcombank...').fill('ACB Hà Nội');
  await dialog.getByRole('button', { name: 'Lưu', exact: true }).click();

  await expect(page.getByText('Đã cập nhật tài sản')).toBeVisible();
  await expect(page.getByText(/Không thể cập nhật|Failed to update/)).toHaveCount(0);
  await expect(dialog).toHaveCount(0);
  const list = await api('owner', 'GET', `/budget/budgets/${budgetId}/invest/assets`);
  const saved = (list.body.assets as { name: string; principal: number; bank_name: string }[]).find((a) => a.name === asset)!;
  expect(Number(saved.principal)).toBe(12_000_000);
  expect(saved.bank_name).toBe('ACB Hà Nội');
});

test('renaming a sharing budget updates its heading at once', async ({ page }) => {
  await loginAs(page, 'owner');
  const before = `Đà Lạt ${tag()}`;
  const budgetId = await newBudget('sharing', before);
  await page.goto(`/vi/budgets/${budgetId}`);
  await expect(page.getByRole('heading', { name: before })).toBeVisible();
  await page.getByRole('tab', { name: 'Cài đặt' }).click();
  const after = `Đà Lạt 2027 ${tag()}`;
  await page.getByLabel('Tên ngân sách').fill(after);
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.getByText('Đã lưu tên')).toBeVisible();
  await expect(page.getByRole('heading', { name: after })).toBeVisible();
  await expect(page.getByRole('heading', { name: before })).toHaveCount(0);
});
