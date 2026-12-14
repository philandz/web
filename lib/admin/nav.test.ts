import { describe, expect, it } from "vitest";

import { ADMIN_NAV, matchAdminNav, visibleAdminNav } from "./nav";

describe("matchAdminNav", () => {
  it("matches the overview only on /admin", () => {
    expect(matchAdminNav("/admin")).toBe("overview");
    expect(matchAdminNav("/admin/")).toBe("overview");
    expect(matchAdminNav("/")).toBeNull();
  });

  it("maps every list route to its item", () => {
    expect(matchAdminNav("/admin/users")).toBe("users");
    expect(matchAdminNav("/admin/organizations")).toBe("orgs");
    expect(matchAdminNav("/admin/budgets")).toBe("budgets");
    expect(matchAdminNav("/admin/portfolios")).toBe("portfolios");
    expect(matchAdminNav("/admin/sharing")).toBe("sharing");
    expect(matchAdminNav("/admin/notifications")).toBe("notifications");
    expect(matchAdminNav("/admin/settings")).toBe("settings");
    expect(matchAdminNav("/vi/admin/audit-logs")).toBe("audit");
  });

  it("keeps detail pages under their list", () => {
    expect(matchAdminNav("/admin/users/abc")).toBe("users");
    expect(matchAdminNav("/admin/organizations/abc")).toBe("orgs");
    expect(matchAdminNav("/admin/budgets/abc")).toBe("budgets");
    expect(matchAdminNav("/admin/portfolios/abc")).toBe("portfolios");
  });

  it("ignores a locale prefix and unknown paths", () => {
    expect(matchAdminNav("/vi/admin/users")).toBe("users");
    expect(matchAdminNav("/en/admin")).toBe("overview");
    expect(matchAdminNav("/admin/usersx")).toBeNull();
    expect(matchAdminNav("/budgets")).toBeNull();
  });
});

describe("visibleAdminNav", () => {
  it("drops flag-gated items when the flag is off", () => {
    const keys = visibleAdminNav(() => false).flatMap((g) => g.items.map((i) => i.key));
    expect(keys).not.toContain("notifications");
    expect(keys).toContain("settings");
  });

  it("keeps everything when flags are on and has unique keys and hrefs", () => {
    const items = visibleAdminNav(() => true).flatMap((g) => g.items);
    expect(items.length).toBe(ADMIN_NAV.flatMap((g) => g.items).length);
    expect(new Set(items.map((i) => i.key)).size).toBe(items.length);
    expect(new Set(items.map((i) => i.href)).size).toBe(items.length);
  });
});
