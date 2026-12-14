import { expect, test } from '@playwright/test';
import { loginAs } from './life-fixture';

test.describe('Life OS: calendar', () => {
  test('shows the family meeting and makes an ICS link that serves the feed', async ({ page, request }) => {
    await loginAs(page, 'owner');
    await page.goto('/en/calendar');
    await expect(page.getByText('Họp gia đình').first()).toBeVisible();
    await page.getByRole('button', { name: 'Sync' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Link name (e.g. iPhone)').fill('Playwright');
    await dialog.getByRole('button', { name: 'Create link' }).click();
    const link = await dialog.getByLabel('New link (shown once):').inputValue();
    expect(link).toMatch(/\/ics\/.+\.ics$/);
    const feed = await request.get(link);
    expect(feed.status()).toBe(200);
    expect(await feed.text()).toContain('BEGIN:VCALENDAR');
  });
});
