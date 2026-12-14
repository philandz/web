import { expect, test } from '@playwright/test';

/**
 * ADR-0006 visual baselines: the fixed specimen at /vi/theme-preview under each of the 13 themes,
 * light and dark, compared against e2e/life-themes-visual.spec.ts-snapshots/. Needs the dev
 * server built with NEXT_PUBLIC_FEATURE_UI_REFRESH=1 (skips otherwise). No login or API data:
 * the page is static, so a diff means a theme or a shared component changed.
 *
 * After an intended change, review the diff in the HTML report, then refresh the baselines:
 *   npx playwright test e2e/life-themes-visual.spec.ts --update-snapshots
 * Baselines are per platform (the file names end in -linux / -darwin); keep the CI one.
 */
const SKINS = [
  'almanac', 'private-bank', 'ledger-blue', 'celadon', 'deep-night', 'candy', 'neon',
  'notebook', 'tropical', 'paper', 'zen', 'tet', 'high-contrast',
] as const;

test.use({ viewport: { width: 1180, height: 900 } });

for (const skin of SKINS) {
  for (const mode of skin === 'deep-night' ? (['dark'] as const) : (['light', 'dark'] as const)) {
    test(`${skin} ${mode}`, async ({ page }) => {
      const res = await page.goto(`/vi/theme-preview?skin=${skin}&mode=${mode}`);
      test.skip(res?.status() === 404, 'UI refresh flag is off');
      await expect(page.locator('main[data-ready="true"]')).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin);
      await expect(page.locator('html')).toHaveClass(mode === 'dark' || skin === 'deep-night' ? /\bdark\b/ : /^(?!.*\bdark\b)/);
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          Array.from(document.images).map((img) => (img.complete ? null : new Promise((r) => { img.onload = img.onerror = r; }))),
        );
      });
      await expect(page).toHaveScreenshot(`${skin}-${mode}.png`, { fullPage: true, maxDiffPixelRatio: 0.002 });
    });
  }
}
