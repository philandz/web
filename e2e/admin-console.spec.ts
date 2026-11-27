import { expect, test, type Page } from '@playwright/test';

/**
 * Admin console: the people-and-organizations flows a platform admin relies on.
 *
 * Needs a super-admin account, so it only runs when PW_ADMIN_EMAIL and PW_ADMIN_PASSWORD are set:
 *   PW_ADMIN_EMAIL=... PW_ADMIN_PASSWORD=... npx playwright test e2e/admin-console.spec.ts
 */
const EMAIL = process.env.PW_ADMIN_EMAIL;
const PASSWORD = process.env.PW_ADMIN_PASSWORD;

test.skip(!EMAIL || !PASSWORD, 'set PW_ADMIN_EMAIL and PW_ADMIN_PASSWORD to run the admin console flows');

async function signIn(page: Page) {
  await page.goto('/vi/login');
  await page.locator('#email').fill(EMAIL as string);
  await page.locator('#password').fill(PASSWORD as string);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL((url) => !url.pathname.includes('/login'));
}

async function confirmDelete(page: Page, typed: string) {
  const dialog = page.getByRole('dialog').last();
  const confirm = dialog.getByRole('button', { name: /^(Xóa|Delete)$/ });
  await expect(confirm).toBeDisabled();
  await dialog.locator('input').fill(typed);
  await expect(confirm).toBeEnabled();
  await confirm.click();
}

/** Dangerous actions ask for the password once per five minutes (admin step-up). */
async function confirmPassword(page: Page) {
  const field = page.locator('#step-up-password');
  await expect(field).toBeVisible();
  await field.fill(PASSWORD as string);
  await page.getByRole('dialog').last().locator('button[type="submit"]').click();
  await expect(field).toBeHidden();
}

test.describe('Admin console', () => {
  test('user lifecycle: create, search, disable, a user who owns an organization cannot be deleted until it is', async ({ page }) => {
    test.setTimeout(120_000);
    await signIn(page);

    const stamp = Date.now();
    const email = `pw-admin-${stamp}@example.com`;
    const name = `PW Admin ${stamp}`;

    // The dashboard's quick action deep-links into the create dialog.
    await page.goto('/vi/admin/users?new=1');
    await page.locator('#cu-email').fill(email);
    await page.locator('#cu-name').fill(name);
    await page.locator('#cu-pass').fill('Passw0rd!123');
    await page.getByRole('dialog').locator('button[type="submit"]').click();
    await expect(page.locator('#cu-email')).toBeHidden();

    // Search is kept in the address bar and narrows the list.
    await page.goto('/vi/admin/users');
    await page.getByPlaceholder(/Tìm|Search/).first().fill(email);
    await expect(page).toHaveURL(/q=/);
    await expect(page.locator('tbody tr')).toHaveCount(1);

    // Detail sheet: disable and re-enable.
    await page.locator('tbody tr').first().click();
    const sheet = page.getByRole('dialog');
    await sheet.getByRole('button', { name: /Vô hiệu hóa|Disable/ }).click();
    await expect(sheet.getByText(/Vô Hiệu|Disabled/)).toBeVisible();
    await sheet.getByRole('button', { name: /Kích hoạt lại|Re-enable/ }).click();
    await expect(sheet.getByText(/Hoạt Động|Active/)).toBeVisible();

    // Every account owns its default organization, so the first delete is refused with a reason.
    await sheet.getByRole('button', { name: /^(Xóa|Delete)$/ }).click();
    await confirmDelete(page, email);
    await confirmPassword(page);
    await expect(page.getByText(/owns 1 organization/)).toBeVisible();

    // Delete the organization from its detail page, then the user goes through.
    await page.goto(`/vi/admin/organizations?q=${encodeURIComponent(name)}`);
    await page.locator('tbody tr').first().click();
    await expect(page.getByRole('heading', { name: new RegExp(name) })).toBeVisible();
    await page.getByRole('button', { name: /^(Xóa|Delete)$/ }).click();
    await confirmDelete(page, `${name}'s Organization`);
    await expect(page).toHaveURL(/\/admin\/organizations$/);

    await page.goto(`/vi/admin/users?q=${encodeURIComponent(email)}`);
    await page.locator('tbody tr').first().click();
    await page.getByRole('dialog').getByRole('button', { name: /^(Xóa|Delete)$/ }).click();
    await confirmDelete(page, email);
    await page.goto(`/vi/admin/users?q=${encodeURIComponent(email)}`);
    await expect(page.locator('tbody').getByText(/Không tìm thấy người dùng|No users found/)).toBeVisible();
  });

  test('an admin cannot delete or disable their own account', async ({ page }) => {
    await signIn(page);
    await page.goto(`/vi/admin/users?q=${encodeURIComponent(EMAIL as string)}`);
    await page.locator('tbody tr').first().click();
    const sheet = page.getByRole('dialog');
    await expect(sheet.getByRole('button', { name: /^(Xóa|Delete)$/ })).toBeDisabled();
    await expect(sheet.getByRole('button', { name: /Vô hiệu hóa|Disable/ })).toBeDisabled();
  });

  test('filters live in the URL and survive a reload', async ({ page }) => {
    await signIn(page);
    await page.goto('/vi/admin/budgets?type=standard');
    await expect(page.getByRole('combobox').first()).toHaveValue('standard');
    await page.reload();
    await expect(page).toHaveURL(/type=standard/);
  });

  test('settings tabs are addressable', async ({ page }) => {
    await signIn(page);
    await page.goto('/vi/admin/settings?tab=telegram');
    await expect(page.getByRole('tab', { name: /Telegram/ })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('tab', { name: /Email/ }).click();
    await expect(page).toHaveURL(/settings(\?tab=email)?$/);
  });

  test('admin changes are written to the audit log and open in detail', async ({ page }) => {
    test.setTimeout(90_000);
    await signIn(page);
    const stamp = Date.now();
    const email = `pw-audit-${stamp}@example.com`;
    await page.goto('/vi/admin/users?new=1');
    await page.locator('#cu-email').fill(email);
    await page.locator('#cu-name').fill(`PW Audit ${stamp}`);
    await page.locator('#cu-pass').fill('Passw0rd!123');
    await page.getByRole('dialog').locator('button[type="submit"]').click();
    await expect(page.locator('#cu-email')).toBeHidden();

    await page.goto(`/vi/admin/audit-logs?q=${encodeURIComponent(email)}`);
    const row = page.locator('tbody tr').first();
    await expect(row).toContainText(/Tạo người dùng|Created user/);
    await row.click();
    const sheet = page.getByRole('dialog');
    await expect(sheet.getByText(email)).toBeVisible();
    // The password typed into the create form never reaches the log.
    await expect(sheet.getByText('[redacted]')).toBeVisible();
    await expect(sheet.getByText('Passw0rd!123')).toHaveCount(0);
  });
});
