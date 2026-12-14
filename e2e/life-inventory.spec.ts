import { expect, test } from '@playwright/test';
import { loginAs, tag } from './life-fixture';

test.describe('Life OS: inventory', () => {
  test('the air conditioner shows its warranty and next maintenance', async ({ page }) => {
    await loginAs(page, 'member');
    await page.goto('/en/inventory');
    const card = page.getByText('Máy lạnh').first();
    await expect(card).toBeVisible();
    await expect(page.getByText(/Warranty: \d+ days left/).first()).toBeVisible();
    await expect(page.getByText(/Maintenance /).first()).toBeVisible();
  });

  test('adding an item with a name only works', async ({ page }) => {
    await loginAs(page, 'owner');
    await page.goto('/en/inventory');
    const name = `Xe máy ${tag()}`;
    await page.getByRole('button', { name: 'Add item' }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Name').fill(name);
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText(name).first()).toBeVisible();
  });
});
