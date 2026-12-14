import { expect, test, type Browser, type Page } from '@playwright/test';

import { apiUrl, getAuthToken, TEST_PASSWORD, uniqueEmail } from './helpers';

/**
 * Release check: one person's whole day on the current UI, plus a friend with an account and a
 * guest without one. Everything goes through the screens a person uses; the API is only read
 * back to check totals. Needs the full stack (identity, budget, category, entry, insight, sharing,
 * planner, focus, notes, gateway) and the web with UI_REFRESH, PERIOD_PLANNING and FOCUS_CITY on.
 */

async function signUp(browser: Browser, name: string): Promise<{ page: Page; email: string }> {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  const email = uniqueEmail('release');
  await page.goto('/en/signup');
  await page.locator('#displayName').fill(name);
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(TEST_PASSWORD);
  await page.locator('#confirmPassword').fill(TEST_PASSWORD);
  await page.locator('button[type="submit"]').click();
  await expect(page.getByRole('heading', { level: 1, name: new RegExp(name) })).toBeVisible({ timeout: 20_000 });
  return { page, email };
}

async function createBudget(page: Page, kind: 'Standard' | 'Sharing', name: string, template?: string) {
  await page.goto('/en/budgets');
  await page.getByRole('button', { name: 'Create Budget' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: new RegExp(`^${kind}`) }).click();
  await dialog.getByPlaceholder('e.g. Household expenses').fill(name);
  if (template) await dialog.locator('select').nth(1).selectOption({ label: template });
  await dialog.getByRole('button', { name: 'Create' }).click();
  // The dialog ends on a step that opens the new budget.
  await page.getByRole('dialog').getByRole('button', { name: 'Open budget' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
}

async function addSharingExpense(page: Page, amount: string, what: string) {
  await page.getByRole('button', { name: 'Add expense' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Amount input' }).fill(amount);
  await dialog.getByPlaceholder('What was this for?').fill(what);
  await dialog.getByRole('button', { name: 'Add expense' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(what).first()).toBeVisible();
}

test.describe('release: full flow on the UI', () => {
  test.describe.configure({ mode: 'serial' });

  test('owner, friend and guest through finance, sharing and Life OS', async ({ browser }) => {
    test.setTimeout(300_000);
    const errors: string[] = [];

    // ---------------------------------------------------------------- owner signs up
    const { page: a, email: aEmail } = await signUp(browser, 'Owner A');
    a.on('pageerror', (e) => errors.push(`A: ${e.message}`));

    // ---------------------------------------------------------------- spending budget
    let budgetId = '';
    await test.step('create a spending budget from a template', async () => {
      await createBudget(a, 'Standard', 'Nhà mình', '50/30/20 Household');
      await a.waitForURL(/\/budgets\/[0-9a-f-]{36}/);
      budgetId = a.url().match(/budgets\/([0-9a-f-]{36})/)![1];
      await expect(a.getByRole('heading', { level: 1, name: 'Nhà mình' })).toBeVisible();
      await expect(a.getByRole('region', { name: 'Left to spend this period' })).toBeVisible();
    });

    await test.step('add one transaction with a category', async () => {
      await a.getByRole('main').getByRole('button', { name: 'Transactions', exact: true }).click();
      await a.getByTestId('add-transaction-menu').click();
      await a.getByRole('menuitem', { name: /^Add Transaction/ }).click();
      const dialog = a.getByRole('dialog');
      await dialog.getByRole('spinbutton').fill('120000');
      await dialog.getByPlaceholder('e.g. Grocery shopping').fill('Đi chợ');
      await dialog.locator('select').selectOption({ label: 'Groceries' });
      await dialog.getByRole('button', { name: 'Add', exact: true }).click();
      await expect(dialog).toBeHidden();
      await expect(a.getByText('Đi chợ').first()).toBeVisible();
    });

    await test.step('quick add several transactions at once', async () => {
      await a.goto(`/vi/budgets/${budgetId}?tab=transactions`);
      await a.getByTestId('add-transaction-menu').click();
      await a.getByTestId('open-quick-add').click();
      const rows: [string, string][] = [['Phở sáng', '45k'], ['Đổ xăng', '80k']];
      for (let i = 0; i < rows.length; i++) {
        if (i > 0) await a.getByRole('button', { name: 'Thêm hàng' }).click();
        await a.getByPlaceholder('VD: Ăn trưa').nth(i).fill(rows[i][0]);
        await a.getByPlaceholder('VD: 50k').nth(i).fill(rows[i][1]);
      }
      await a.getByRole('button', { name: 'Lưu 2 giao dịch' }).click();
      await expect(a.getByText('Đã lưu giao dịch')).toBeVisible();
    });

    await test.step('totals agree between the API and the overview', async () => {
      const token = await getAuthToken(a);
      const res = await a.request.get(apiUrl(`/api/entry/budgets/${budgetId}/entries?page=1&page_size=50`), {
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(res.status()).toBe(200);
      const body = await res.json();
      const entries = (body.entries ?? body.items ?? []) as { amount: number }[];
      expect(entries.reduce((s, e) => s + Number(e.amount), 0)).toBe(245_000);

      await a.goto(`/en/budgets/${budgetId}`);
      await expect(a.getByRole('region', { name: 'Left to spend this period' })).toContainText(/245[.,]000/);
    });

    // ---------------------------------------------------------------- sharing with a friend and a guest
    let joinLink = '';
    await test.step('create a group budget and an invite link', async () => {
      await createBudget(a, 'Sharing', 'Đà Lạt');
      await a.waitForURL(/\/sharing\/[0-9a-f-]{36}/);
      await a.getByRole('button', { name: 'Invite members' }).click();
      const dialog = a.getByRole('dialog');
      await dialog.getByRole('button', { name: 'Generate new link' }).click();
      const box = dialog.getByRole('textbox');
      await expect(box).toHaveValue(/join-budget\?token=/);
      joinLink = await box.inputValue();
      await a.keyboard.press('Escape');
    });
    const tripUrl = a.url();

    await test.step('a guest without an account joins and adds an expense', async () => {
      const g = await (await browser.newContext()).newPage();
      g.on('pageerror', (e) => errors.push(`guest: ${e.message}`));
      await g.goto(joinLink);
      await g.getByRole('textbox', { name: 'Your display name' }).fill('Khách C');
      await g.getByRole('button', { name: 'Join this trip' }).click();
      await g.waitForURL(/\/sharing\/[0-9a-f-]{36}/, { timeout: 15_000 });
      await addSharingExpense(g, '300000', 'Thuê xe');
    });

    await test.step('a friend with an account joins with it, under their own name', async () => {
      const { page: b } = await signUp(browser, 'Bạn B');
      b.on('pageerror', (e) => errors.push(`B: ${e.message}`));
      await b.goto(joinLink);
      await b.getByTestId('join-as-member').click();
      await b.waitForURL(/\/sharing\/[0-9a-f-]{36}/, { timeout: 15_000 });
      await b.getByRole('tab', { name: 'Members' }).click();
      await expect(b.getByText('Bạn B').first()).toBeVisible();
      await expect(b.getByText('Anonymous')).toHaveCount(0);
      await b.getByRole('tab', { name: 'Expenses' }).click();
      await addSharingExpense(b, '600000', 'Khách sạn');
    });

    await test.step('the owner sees everyone and who owes whom', async () => {
      await a.goto(tripUrl);
      await expect(a.getByText('Thuê xe').first()).toBeVisible();
      await expect(a.getByText('Khách sạn').first()).toBeVisible();
      await a.getByRole('tab', { name: 'Balances & settlement' }).click();
      await expect(a.getByText("No transfers needed — everyone's balanced.")).toHaveCount(0);
    });

    // ---------------------------------------------------------------- Life OS in the owner's workspace
    await test.step('turn on planner, focus and notes', async () => {
      await a.goto('/en/settings/modules');
      for (const name of ['Planner', 'Focus & habits', 'Notes']) {
        const row = a.getByRole('listitem').filter({ has: a.getByText(name, { exact: true }) });
        const sw = row.getByRole('switch', { name: 'On for workspace' });
        await sw.click();
        await expect(sw).toBeChecked();
      }
    });

    await test.step('a task: add and tick it', async () => {
      await a.goto('/en/tasks');
      const title = 'Đóng tiền điện';
      await a.getByLabel('Add a task… (Enter to save)').fill(title);
      await a.keyboard.press('Enter');
      await a.getByRole('checkbox', { name: title }).click();
      await expect(a.getByText(`Done: “${title}”.`)).toBeVisible();
    });

    await test.step('a lunar death anniversary with a preparation checklist', async () => {
      await a.goto('/en/dates');
      await a.getByRole('button', { name: 'Add date' }).first().click();
      const dialog = a.getByRole('dialog');
      await dialog.locator('#date-title').fill('Giỗ ông');
      await dialog.getByLabel('Type').selectOption('death_anniversary');
      await dialog.getByRole('button', { name: 'Lunar', exact: true }).click();
      await dialog.getByLabel('Lunar day').selectOption('10');
      await dialog.getByLabel('Lunar month').selectOption('3');
      await expect(dialog.getByText(/Next:/)).toBeVisible();
      await dialog.getByRole('button', { name: 'Save' }).click();
      await expect(dialog).toBeHidden();

      const card = a.locator('article').filter({ hasText: 'Giỗ ông' });
      await card.getByRole('button', { name: 'Edit' }).click();
      await a.getByRole('menuitem', { name: 'Add a preparation checklist' }).click();
      const checklist = a.getByRole('dialog');
      await expect(checklist.getByRole('checkbox')).toHaveCount(5);
      await checklist.getByRole('button', { name: 'Create 5 steps' }).click();
      await expect(a.getByText('Checklist created')).toBeVisible();
      await a.goto('/en/tasks');
      await a.getByRole('button', { name: 'Upcoming', exact: true }).click();
      await expect(a.getByText('Prepare for Giỗ ông').first()).toBeVisible();
    });

    await test.step('a note', async () => {
      await a.goto('/en/notes');
      await a.getByRole('button', { name: 'New note' }).first().click();
      const blank = a.getByRole('menuitem', { name: 'Blank' }).or(a.getByRole('button', { name: 'Blank' }));
      if (await blank.count()) await blank.first().click();
      await a.getByLabel('Title').first().fill('Đi chợ cuối tuần');
      await a.getByRole('textbox', { name: 'Content' }).first().fill('- Rau\n- Thịt');
      await expect(a.getByText('Saved', { exact: true })).toBeVisible({ timeout: 10_000 });
    });

    await test.step('a pomodoro: start, then give up', async () => {
      await a.goto('/en/pomodoro');
      await a.getByRole('button', { name: 'Start', exact: true }).click();
      await expect(a.getByText('Running').first()).toBeVisible();
      await a.getByRole('button', { name: 'Give up' }).click();
      await a.getByRole('dialog').getByRole('button', { name: 'Discard' }).click();
      await expect(a.getByRole('button', { name: 'Start', exact: true })).toBeVisible();
    });

    // ---------------------------------------------------------------- appearance, sign out, sign in
    await test.step('switch theme and dark mode, then back', async () => {
      await a.goto('/en/settings');
      const html = a.locator('html');
      await a.getByRole('button', { name: /^Ledger blue/ }).click();
      await expect(html).toHaveAttribute('data-skin', 'ledger-blue');
      await a.getByRole('main').getByRole('button', { name: 'Dark', exact: true }).click();
      await expect(html).toHaveClass(/\bdark\b/);
      await a.getByRole('button', { name: /^Almanac/ }).click();
      await a.getByRole('main').getByRole('button', { name: 'Light', exact: true }).click();
      await expect(html).toHaveAttribute('data-skin', 'almanac');
      await expect(html).not.toHaveClass(/\bdark\b/);
    });

    await test.step('sign out from the user menu and sign in again', async () => {
      await a.goto('/en');
      await a.locator('aside').getByRole('button', { name: /Owner A/ }).click();
      await a.getByRole('button', { name: 'Sign out' }).click();
      await a.waitForURL(/\/login/);
      await a.locator('#email').fill(aEmail);
      await a.locator('#password').fill(TEST_PASSWORD);
      await a.locator('button[type="submit"]').click();
      await a.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 15_000 });
      // With one workspace the picker flashes and enters it by itself.
      await expect(a.getByRole('heading', { level: 1, name: /Owner A/ })).toBeVisible({ timeout: 20_000 });
    });

    expect(errors).toEqual([]);
  });
});
