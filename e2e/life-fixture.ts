import { readFileSync } from 'node:fs';
import { Page, expect, request } from '@playwright/test';
import { seedAuthState } from './helpers';

/**
 * Life OS specs run against the workspace that `infra/scripts/life-os/seed.py` creates.
 * Run the seed first; it writes users, tokens and ids to LIFEOS_STATE:
 *
 *   (cd ../infra/scripts/life-os && python3 seed.py)
 *   PW_API_URL=http://127.0.0.1:9100 npx playwright test e2e/life-
 *
 * Each spec logs in as one of: owner, admin, member, outsider. The owner's "Nhà A" holds the
 * shared data; the outsider's "Nhà B" is a separate org.
 */
export type Role = 'owner' | 'admin' | 'member' | 'outsider';

export interface LifeState {
  run: string;
  org_a: string;
  org_b: string;
  users: Record<Role, { email: string; token: string; user_id: string; personal_org: string; name?: string }>;
  ids: Record<string, string[]>;
  ids_b: { task: string; note: string };
}

const STATE_FILE = process.env.LIFEOS_STATE || '/tmp/life-os-state.json';
export const API = (process.env.PW_API_URL || 'http://127.0.0.1:9100').replace(/\/$/, '');
export const PASSWORD = 'Aa@123456';

let cached: LifeState | null = null;
export function lifeState(): LifeState {
  if (!cached) {
    try {
      cached = JSON.parse(readFileSync(STATE_FILE, 'utf8')) as LifeState;
    } catch {
      throw new Error(`No Life OS seed at ${STATE_FILE}. Run infra/scripts/life-os/seed.py first.`);
    }
  }
  return cached;
}

/** Calls the gateway as `role` (paths start after /api, e.g. `/planner/orgs/…`). */
export async function api(role: Role, method: string, path: string, data?: unknown) {
  const s = lifeState();
  const ctx = await request.newContext();
  const res = await ctx.fetch(`${API}/api${path}`, {
    method,
    data,
    headers: { Authorization: `Bearer ${s.users[role].token}` },
  });
  const text = await res.text();
  let body: any = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  await ctx.dispose();
  return { status: res.status(), body };
}

/**
 * Logs in as `role` through the API (fresh token, so a long-ago seed still works) and seeds the
 * browser session with `org` selected (default: Nhà A, or Nhà B for the outsider).
 */
export async function loginAs(page: Page, role: Role, org?: string) {
  const s = lifeState();
  const ctx = await request.newContext();
  const res = await ctx.post(`${API}/api/identity/login`, { data: { email: s.users[role].email, password: PASSWORD } });
  expect(res.status(), `login ${role}: ${await res.text()}`).toBe(200);
  const body = await res.json();
  await ctx.dispose();
  s.users[role].token = body.access_token;
  await seedAuthState(page, {
    token: body.access_token,
    userType: 'normal',
    profile: { id: s.users[role].user_id, displayName: role, email: s.users[role].email },
    organizations: body.organizations,
    selectedOrgId: org ?? (role === 'outsider' ? s.org_b : s.org_a),
  });
  return s;
}

/** YYYY-MM-DD, `days` from today (local time, like the app). */
export function ymd(days = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** A short unique suffix so reruns don't trip over each other's rows. */
export const tag = () => Math.random().toString(36).slice(2, 7);
