import { expect, test } from '@playwright/test';

import { api, loginAs } from './life-fixture';

/**
 * ADR-0006: every theme applies, in light and dark, on the main screens. Needs the dev server
 * built with NEXT_PUBLIC_FEATURE_UI_REFRESH=1 (skips otherwise). Screenshots go to
 * test-results/themes/ for review; they are not compared against a baseline yet.
 */
const SKINS = [
  'almanac', 'private-bank', 'ledger-blue', 'celadon', 'deep-night', 'candy', 'neon',
  'notebook', 'tropical', 'paper', 'zen', 'tet', 'high-contrast',
] as const;
const PAGES = [
  { name: 'home', path: '/vi' },
  { name: 'tasks', path: '/vi/tasks' },
];

async function setTheme(theme: string, colorMode: 'light' | 'dark') {
  const res = await api('owner', 'PUT', '/identity/me/preferences', {
    theme, color_mode: colorMode, module_colors: true, font_scale: 'md', hidden_modules: [],
  });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
}

test.describe('themes', () => {
  // Both tests change the same account's theme: run them one after the other.
  test.describe.configure({ mode: 'serial' });
  test.setTimeout(240_000);
  test.afterAll(async () => setTheme('almanac', 'light'));

  for (const mode of ['light', 'dark'] as const) {
    test(`all 13 themes apply in ${mode}`, async ({ page }) => {
      await loginAs(page, 'owner');
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      for (const skin of SKINS) {
        await setTheme(skin, mode);
        for (const p of PAGES) {
          await page.goto(p.path);
          const html = page.locator('html');
          if (skin === SKINS[0] && p.name === 'home') {
            const on = await expect(html).toHaveAttribute('data-skin', /.+/, { timeout: 15_000 }).then(() => true, () => false);
            test.skip(!on, 'UI refresh flag is off');
          }
          await expect(html).toHaveAttribute('data-skin', skin);
          await expect(html).toHaveClass(skin === 'deep-night' || mode === 'dark' ? /\bdark\b/ : /^(?!.*\bdark\b)/);
          await page.waitForLoadState('load');
          await page.screenshot({ path: `test-results/themes/${skin}-${mode}-${p.name}.png`, fullPage: false });
        }
      }
      expect(errors).toEqual([]);
    });
  }
});
