import { expect, test } from '@playwright/test';

import { loginAs, tag } from './life-fixture';

/**
 * QA 2026-12-04 (budget CRUD): Create Budget opened with Enter left focus on the page, Tab walked
 * the page behind it, arrows did not move the type choice, the close button was squashed and partly
 * off a 320 px screen, and there was no way to the new budget after creating it.
 */
const inDialog = (page: import('@playwright/test').Page) =>
  page.evaluate(() => !!document.activeElement?.closest('[role=dialog]'));

test('create budget works from the keyboard and opens the new budget', async ({ page }) => {
  test.setTimeout(60_000);
  await loginAs(page, 'owner');
  await page.goto('/vi/budgets');
  const opener = page.getByRole('button', { name: /Tạo ngân sách/ }).first();
  await opener.focus();
  await page.keyboard.press('Enter');

  const dialog = page.getByRole('dialog', { name: 'Bạn muốn tạo gì?' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('radio', { name: /Tiêu chuẩn/ })).toBeFocused();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press(i % 2 ? 'Shift+Tab' : 'Tab');
    expect(await inDialog(page), `focus left the dialog after ${i + 1} Tab presses`).toBe(true);
  }

  // Arrows move the choice; Enter goes on with it.
  await dialog.getByRole('radio', { name: /Tiêu chuẩn/ }).focus();
  await page.keyboard.press('ArrowDown');
  await expect(dialog.getByRole('radio', { name: /Tiết kiệm/ })).toBeFocused();
  await expect(dialog.getByRole('radio', { name: /Tiết kiệm/ })).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('ArrowUp');
  await expect(dialog.getByRole('radio', { name: /Tiêu chuẩn/ })).toBeFocused();
  await page.keyboard.press('Enter');

  const form = page.getByRole('dialog', { name: 'Tạo ngân sách' });
  await expect(form.getByLabel('Tên ngân sách')).toBeFocused();
  const name = `Bàn phím ${tag()}`;
  await page.keyboard.type(name);
  await page.keyboard.press('Enter');

  const done = page.getByRole('dialog', { name: `Đã tạo «${name}»` });
  await expect(done.getByRole('button', { name: 'Mở ngân sách' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/vi\/budgets\/[0-9a-f-]{36}/);
  await expect(page.getByText(name).first()).toBeVisible();
});

test('closing with Escape gives focus back to the button that opened it', async ({ page }) => {
  await loginAs(page, 'owner');
  await page.goto('/vi/budgets');
  const opener = page.getByRole('button', { name: /Tạo ngân sách/ }).first();
  await opener.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test('at 320×568 the dialog, its close button and its actions fit on screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await loginAs(page, 'owner');
  await page.goto('/vi/budgets');
  await page.getByRole('button', { name: /Tạo ngân sách/ }).first().click();
  await page.getByRole('radio', { name: /Tiêu chuẩn/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Tạo ngân sách' });
  const close = dialog.getByRole('button', { name: 'Close' });
  for (const scroll of [0, 10_000]) {
    await dialog.evaluate((d, y) => d.scrollTo(0, y), scroll);
    const box = (await close.boundingBox())!;
    expect(box.height, 'close button keeps its size').toBeGreaterThanOrEqual(24);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
  }
  await expect(dialog.getByRole('button', { name: 'Tạo', exact: true })).toBeInViewport({ ratio: 1 });
  const d = (await dialog.boundingBox())!;
  expect(d.y + d.height).toBeLessThanOrEqual(568);
});
