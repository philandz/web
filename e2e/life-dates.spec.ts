import { expect, test } from '@playwright/test';
import { loginAs, tag } from './life-fixture';

test.describe('Life OS: important dates', () => {
  test('member sees the shared dates with their next occurrence', async ({ page }) => {
    await loginAs(page, 'member');
    await page.goto('/en/dates');
    for (const title of ['Giỗ ông nội', 'Sinh nhật mẹ', 'Cúng ông Táo', 'Hết hạn hộ chiếu']) {
      await expect(page.getByText(title, { exact: false }).first()).toBeVisible();
    }
  });

  test('owner adds a yearly lunar date and it shows up with a solar preview', async ({ page }) => {
    await loginAs(page, 'owner');
    await page.goto('/en/dates');
    const title = `Giỗ bà ${tag()}`;
    await page.getByRole('button', { name: 'Add date' }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('#date-title').fill(title);
    await dialog.getByLabel('Type').selectOption('death_anniversary');
    await dialog.getByRole('button', { name: 'Lunar', exact: true }).click();
    await dialog.getByLabel('Lunar day').selectOption('10');
    await dialog.getByLabel('Lunar month').selectOption('3');
    await expect(dialog.getByText(/Next:/)).toBeVisible();
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText(title).first()).toBeVisible();
  });

  test('a one-off lunar date without a year is refused', async ({ page }) => {
    await loginAs(page, 'owner');
    await page.goto('/en/dates');
    await page.getByRole('button', { name: 'Add date' }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('#date-title').fill(`Không năm ${tag()}`);
    await dialog.getByRole('button', { name: 'Lunar', exact: true }).click();
    await dialog.getByRole('button', { name: 'Once', exact: true }).click();
    await dialog.getByLabel('Lunar day').selectOption('1');
    await dialog.getByLabel('Lunar month').selectOption('1');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog.getByText('A one-off lunar date needs its year.')).toBeVisible();
  });
});
