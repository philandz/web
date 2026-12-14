import { expect, test } from '@playwright/test';

import { registerAndLogin } from './helpers';

/**
 * QA 2026-12-04: with the Candy save held back 550 ms, picking Neon right after it showed Neon,
 * then Candy's late write won and came back after a reload. The newest choice must win, on screen
 * and in what is stored.
 */
test.describe('theme picker', () => {
  test.skip(
    !['1', 'true'].includes((process.env.NEXT_PUBLIC_FEATURE_UI_REFRESH ?? process.env.FEATURE_UI_REFRESH ?? '').toLowerCase()),
    'UI refresh flag is off',
  );

  test('the last theme picked is the one kept, even if an earlier save is slower', async ({ page }) => {
    await registerAndLogin(page);
    // Sign-up ends on the home page; wait for it so it does not pull us back from settings.
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
    await page.goto('/en/settings');
    await expect(page.getByRole('button', { name: /^Candy/ })).toBeVisible();
    const html = page.locator('html');

    let held = false;
    await page.route('**/api/identity/**preferences**', async (route) => {
      const body = route.request().postData() ?? '';
      if (route.request().method() !== 'GET' && !held && body.includes('"candy"')) {
        held = true;
        await new Promise((r) => setTimeout(r, 550));
      }
      await route.continue();
    });

    await page.getByRole('button', { name: /^Candy/ }).click();
    await page.getByRole('button', { name: /^Night city/ }).click();
    await expect(html).toHaveAttribute('data-skin', 'neon');

    // Let the held Candy save and everything after it finish, then check what was stored.
    await page.waitForTimeout(1500);
    await expect(html).toHaveAttribute('data-skin', 'neon');
    expect(held).toBe(true);

    await page.unroute('**/api/identity/**preferences**');
    await page.reload();
    await expect(html).toHaveAttribute('data-skin', 'neon');
  });
});
