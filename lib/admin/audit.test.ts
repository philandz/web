import { describe, expect, it } from "vitest";

import { auditActionKey, auditRangeFrom, auditStatusTone, auditTargetHref, formatAuditPayload } from "@/lib/admin/audit";

describe("audit helpers", () => {
  it("maps dotted actions to i18n keys", () => {
    expect(auditActionKey("user.update")).toBe("user_update");
    expect(auditActionKey("organization.member-delete")).toBe("organization_member_delete");
  });

  it("links to the object page except for deletions and unknown types", () => {
    expect(auditTargetHref({ targetType: "organization", targetId: "o1", action: "organization.update" })).toBe(
      "/admin/organizations/o1",
    );
    expect(auditTargetHref({ targetType: "user", targetId: "u1", action: "user.update" })).toBe("/admin/users?user=u1");
    expect(auditTargetHref({ targetType: "user", targetId: "u1", action: "user.delete" })).toBeNull();
    expect(auditTargetHref({ targetType: "admin", targetId: "", action: "admin.step_up" })).toBeNull();
    expect(auditTargetHref({ targetType: "settings", targetId: "resend", action: "settings.resend_update" })).toBe(
      "/admin/settings",
    );
  });

  it("pretty-prints JSON payloads and hides empty ones", () => {
    expect(formatAuditPayload('{"a":1}')).toBe('{\n  "a": 1\n}');
    expect(formatAuditPayload("{}")).toBeNull();
    expect(formatAuditPayload("")).toBeNull();
    expect(formatAuditPayload("plain")).toBe("plain");
  });

  it("turns range presets into a lower bound", () => {
    const now = 10 * 24 * 60 * 60 * 1000;
    expect(auditRangeFrom("7d", now)).toBe(3 * 24 * 60 * 60 * 1000);
    expect(auditRangeFrom("", now)).toBeUndefined();
    expect(auditRangeFrom("bogus", now)).toBeUndefined();
  });

  it("colours results by status class", () => {
    expect(auditStatusTone(200)).toBe("success");
    expect(auditStatusTone(412)).toBe("warning");
    expect(auditStatusTone(500)).toBe("danger");
  });
});
