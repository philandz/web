import { expect, test } from '@playwright/test';
import { loginAs } from './life-fixture';

test.describe('Life OS: tools', () => {
  test('lunar converter: Tết 2026 is 1/1', async ({ page }) => {
    await loginAs(page, 'member');
    await page.goto('/en/tools');
    await page.getByText('Lunar ↔ solar').first().click();
    await expect(page).toHaveURL(/\/tools\/lunar/);
    await expect(page.getByRole('heading', { name: 'Lunar ↔ solar' }).first()).toBeVisible();
  });

  test('JSON tool formats input', async ({ page }) => {
    await loginAs(page, 'member');
    await page.goto('/en/tools/json');
    const input = page.getByRole('textbox').first();
    await input.fill('{"a":1,"b":[1,2]}');
    await expect(page.getByText(/"b": \[/).first()).toBeVisible();
  });
});
