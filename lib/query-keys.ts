// Centralized React Query key factories.
// All keys are typed as const arrays to enable precise cache invalidation.

export const budgetKeys = {
  all: ["budgets"] as const,
  lists: () => [...budgetKeys.all, "list"] as const,
  list: (params: object) => [...budgetKeys.lists(), params] as const,
  details: () => [...budgetKeys.all, "detail"] as const,
  detail: (id: string) => [...budgetKeys.details(), id] as const,
  members: (budgetId: string) => [...budgetKeys.detail(budgetId), "members"] as const,
  envelope: (budgetId: string) => [...budgetKeys.detail(budgetId), "envelope"] as const,
  burnRate: (budgetId: string) => [...budgetKeys.detail(budgetId), "burn-rate"] as const,
  rollover: (budgetId: string) => [...budgetKeys.detail(budgetId), "rollover"] as const,
  templates: () => [...budgetKeys.all, "templates"] as const,
};

export const categoryKeys = {
  all: ["categories"] as const,
  list: (budgetId: string) => [...categoryKeys.all, budgetId] as const,
  detail: (categoryId: string) => [...categoryKeys.all, "detail", categoryId] as const,
};

export const transactionKeys = {
  all: ["transactions"] as const,
  lists: () => [...transactionKeys.all, "list"] as const,
  list: (params: object) => [...transactionKeys.lists(), params] as const,
  detail: (id: string) => [...transactionKeys.all, "detail", id] as const,
  attachments: (entryId: string) => [...transactionKeys.all, "attachments", entryId] as const,
  comments: (entryId: string) => [...transactionKeys.all, "comments", entryId] as const,
  summary: (budgetId: string) => [...transactionKeys.all, "summary", budgetId] as const,
  recurring: (budgetIds: string[]) => [...transactionKeys.all, "recurring", budgetIds] as const,
};

export const investKeys = {
  all: ["invest"] as const,
  assets: (budgetId: string) => [...investKeys.all, budgetId, "assets"] as const,
  portfolio: (budgetId: string) => [...investKeys.all, budgetId, "portfolio"] as const,
  snapshots: (assetId: string) => [...investKeys.all, "snapshots", assetId] as const,
};

export const portfolioKeys = {
  all: ["portfolio"] as const,
  lists: () => [...portfolioKeys.all, "list"] as const,
  list: (params: { budgetId: string; source?: string }) =>
    [...portfolioKeys.lists(), params] as const,
  details: () => [...portfolioKeys.all, "detail"] as const,
  detail: (budgetId: string, assetId: string) =>
    [...portfolioKeys.details(), budgetId, assetId] as const,
  summary: (budgetId: string, source?: string) =>
    [...portfolioKeys.all, "summary", budgetId, source ?? "auto"] as const,
  fund: (budgetId: string) => [...portfolioKeys.all, "fund", budgetId] as const,
  fundMovements: (budgetId: string, page = 1) =>
    [...portfolioKeys.fund(budgetId), "movements", page] as const,
  observations: (budgetId: string, assetId: string) =>
    [...portfolioKeys.detail(budgetId, assetId), "observations"] as const,
  activity: (budgetId: string, assetId: string) =>
    [...portfolioKeys.detail(budgetId, assetId), "activity"] as const,
};

export const debtKeys = {
  all: ["debt"] as const,
  book: (budgetId: string) => [...debtKeys.all, budgetId] as const,
  summary: (budgetId: string) => [...debtKeys.book(budgetId), "summary"] as const,
  accounts: (budgetId: string) => [...debtKeys.book(budgetId), "accounts"] as const,
  schedule: (budgetId: string, accountId: string) =>
    [...debtKeys.book(budgetId), "schedule", accountId] as const,
  payments: (budgetId: string, accountId: string) =>
    [...debtKeys.book(budgetId), "payments", accountId || "all"] as const,
  events: (budgetId: string, accountId: string) =>
    [...debtKeys.book(budgetId), "events", accountId || "all"] as const,
};

export const settingsKeys = {
  all: ["settings"] as const,
  resend: () => [...settingsKeys.all, "resend"] as const,
};

// Sharing keys live here so every sharing query (list, detail, balances)
// resolves to the same cache entry. Each collection uses its own segment
// so invalidating one does not nuke the others.
export const sharingKeys = {
  all: ["sharing"] as const,
  expenses: (budgetId: string) => [...sharingKeys.all, "expenses", budgetId] as const,
  settlement: (budgetId: string) => [...sharingKeys.all, "settlement", budgetId] as const,
  settlements: (budgetId: string) => [...sharingKeys.all, "settlements", budgetId] as const,
  participants: (budgetId: string) => [...sharingKeys.all, "participants", budgetId] as const,
  balances: (budgetId: string) => [...sharingKeys.all, "balances", budgetId] as const,
  activity: (budgetId: string) => [...sharingKeys.all, "activity", budgetId] as const,
  comments: (expenseId: string) => [...sharingKeys.all, "comments", expenseId] as const,
  budget: (budgetId: string) => [...sharingKeys.all, "budget", budgetId] as const,
  orgMembers: (orgId: string) => [...sharingKeys.all, "orgMembers", orgId] as const,
};

export const planKeys = {
  all: ["plan"] as const,
  // The budget id comes first so `planKeys.budget(id)` is a prefix of every
  // per-budget key and invalidating it actually refreshes plan + summary.
  summary: (budgetId: string, offset: number) => [...planKeys.all, budgetId, "summary", offset] as const,
  plan: (budgetId: string, offset: number) => [...planKeys.all, budgetId, "plan", offset] as const,
  budget: (budgetId: string) => [...planKeys.all, budgetId] as const,
};

export const notificationKeys = {
  all: ["notifications"] as const,
  inbox: (params: object) => [...notificationKeys.all, "inbox", params] as const,
  inboxAll: () => [...notificationKeys.all, "inbox"] as const,
  unread: () => [...notificationKeys.all, "unread-count"] as const,
  banners: (locale: string) => [...notificationKeys.all, "banners", locale] as const,
  preferences: () => [...notificationKeys.all, "preferences"] as const,
  adminBroadcasts: (params: object) => [...notificationKeys.all, "admin-broadcasts", params] as const,
  adminBroadcastsAll: () => [...notificationKeys.all, "admin-broadcasts"] as const,
};

export const workspaceKeys = {
  all: ["workspace"] as const,
  preferences: () => [...workspaceKeys.all, "preferences"] as const,
  modules: (orgId: string) => [...workspaceKeys.all, "modules", orgId] as const,
};

export const plannerKeys = {
  all: ["planner"] as const,
  dates: (orgId: string) => [...plannerKeys.all, "dates", orgId] as const,
  occurrences: (orgId: string, from: string, to: string) => [...plannerKeys.all, "occurrences", orgId, from, to] as const,
  contacts: (orgId: string) => [...plannerKeys.all, "contacts", orgId] as const,
  tasks: (orgId: string, q: Record<string, string | undefined>) => [...plannerKeys.all, "tasks", orgId, q] as const,
  projects: (orgId: string, archived: boolean) => [...plannerKeys.all, "projects", orgId, archived] as const,
  calendars: (orgId: string) => [...plannerKeys.all, "calendars", orgId] as const,
  agenda: (orgId: string, from: string, to: string) => [...plannerKeys.all, "agenda", orgId, from, to] as const,
  icsTokens: (orgId: string) => [...plannerKeys.all, "ics-tokens", orgId] as const,
  items: (orgId: string, q: string, category: string) => [...plannerKeys.all, "items", orgId, q, category] as const,
  holdings: (orgId: string) => [...plannerKeys.all, "holdings", orgId] as const,
  orphans: (orgId: string) => [...plannerKeys.all, "orphans", orgId] as const,
};

export const focusKeys = {
  all: ["focus"] as const,
  current: () => [...focusKeys.all, "current"] as const,
  sessions: (orgId: string, from: string, to: string) => [...focusKeys.all, "sessions", orgId, from, to] as const,
  stats: (orgId: string, from: string, to: string) => [...focusKeys.all, "stats", orgId, from, to] as const,
  habits: (orgId: string, archived: boolean) => [...focusKeys.all, "habits", orgId, archived] as const,
  history: (id: string, from: string, to: string) => [...focusKeys.all, "history", id, from, to] as const,
  catalog: (orgId: string) => [...focusKeys.all, "catalog", orgId] as const,
  city: (orgId: string, userId: string, from: string, to: string) => [...focusKeys.all, "city", orgId, userId, from, to] as const,
  prefs: () => [...focusKeys.all, "prefs"] as const,
  unseen: () => [...focusKeys.all, "unseen"] as const,
};

export const notesKeys = {
  all: ["notes"] as const,
  list: (orgId: string, q: Record<string, unknown>) => [...notesKeys.all, "list", orgId, q] as const,
  note: (id: string) => [...notesKeys.all, "note", id] as const,
  versions: (id: string) => [...notesKeys.all, "versions", id] as const,
  version: (id: string, v: number) => [...notesKeys.all, "version", id, v] as const,
  tags: (orgId: string) => [...notesKeys.all, "tags", orgId] as const,
};
