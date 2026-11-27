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

  test('organization support: add a member, promote, transfer ownership, find it with quick search', async ({ page }) => {
    test.setTimeout(150_000);
    await signIn(page);
    const stamp = Date.now();
    const ownerEmail = `pw-org-owner-${stamp}@example.com`;
    const memberEmail = `pw-org-member-${stamp}@example.com`;
    for (const [email, name] of [[ownerEmail, `PW Owner ${stamp}`], [memberEmail, `PW Member ${stamp}`]]) {
      await page.goto('/vi/admin/users?new=1');
      await page.locator('#cu-email').fill(email);
      await page.locator('#cu-name').fill(name);
      await page.locator('#cu-pass').fill('Passw0rd!123');
      await page.getByRole('dialog').locator('button[type="submit"]').click();
      await expect(page.locator('#cu-email')).toBeHidden();
    }

    // Quick search (Ctrl+K) finds the owner's default organization and opens it.
    await page.keyboard.press('Control+k');
    await page.getByRole('combobox', { name: /Nhập tên|Type a name/ }).fill(`PW Owner ${stamp}`);
    const orgHit = page.getByRole('option', { name: new RegExp(`PW Owner ${stamp}'s Organization`) });
    await expect(orgHit).toBeVisible();
    await orgHit.click();
    await expect(page.getByRole('heading', { name: new RegExp(`PW Owner ${stamp}`) })).toBeVisible();

    // Add the second account as a member.
    await page.getByRole('button', { name: /Thêm thành viên|Add member/ }).click();
    const addDialog = page.getByRole('dialog').last();
    await addDialog.locator('[aria-haspopup="listbox"]').click();
    await page.getByPlaceholder(/Tìm|Search/).last().fill(memberEmail);
    await page.getByRole('option', { name: new RegExp(memberEmail) }).click();
    await addDialog.locator('button[type="submit"]').click();
    const memberRow = page.locator('tbody tr', { hasText: memberEmail });
    await expect(memberRow).toBeVisible();

    // Promote to admin, then hand over ownership (needs the password).
    await memberRow.getByRole('button', { name: /Thao tác|Actions/ }).click();
    await page.getByRole('menuitem', { name: /Đặt làm quản trị viên|Make admin/ }).click();
    await expect(memberRow.getByText(/^(Quản trị|Admin)$/)).toBeVisible();
    await memberRow.getByRole('button', { name: /Thao tác|Actions/ }).click();
    await page.getByRole('menuitem', { name: /Chuyển quyền chủ sở hữu|Transfer ownership/ }).click();
    await page.getByRole('dialog').last().getByRole('button', { name: /Chuyển quyền chủ sở hữu|Transfer ownership/ }).click();
    // Each test runs in a fresh browser, so the password is asked here.
    await confirmPassword(page);
    await expect(memberRow.getByText(/Chủ sở hữu|Owner/)).toBeVisible();

    // The change is in the organization's history.
    await expect(page.getByText(/Chuyển chủ sở hữu|Transferred ownership/).first()).toBeVisible();
  });
});
