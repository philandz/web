import { expect, test } from '@playwright/test';
import { loginAs } from './life-fixture';

test.describe('Life OS: weekly review', () => {
  test('the review page loads for a member', async ({ page }) => {
    await loginAs(page, 'member');
    await page.goto('/en/review');
    await expect(page.locator('main').first()).toBeVisible();
    await expect(page.getByText(/error|went wrong/i)).toHaveCount(0);
  });
});
