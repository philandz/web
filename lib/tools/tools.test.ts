import { describe, expect, it } from "vitest";

import { age, daysBetween, workingDays } from "./dates";
import { base64Decode, base64Encode, cidr, cronNext, decodeJwt, digest, formatJson, fromTimestamp } from "./dev";
import { compound, loanSchedule, monthlyForGoal } from "./finance";

describe("finance", () => {
  it("annuity and equal-principal schedules", () => {
    const a = loanSchedule(120_000_000, 12, 12, "annuity");
    expect(a.rows).toHaveLength(12);
    expect(Math.round(a.rows[0].payment)).toBe(10_661_855);
    expect(Math.round(a.rows[11].balance)).toBe(0);
    const e = loanSchedule(120_000_000, 12, 12, "equal_principal");
    expect(Math.round(e.rows[0].payment)).toBe(11_200_000);
    expect(Math.round(e.rows[11].payment)).toBe(10_100_000);
    expect(Math.round(e.totalInterest)).toBe(7_800_000);
    expect(loanSchedule(0, 10, 12, "annuity").rows).toEqual([]);
  });

  it("compound interest and savings goals", () => {
    const c = compound(0, 1_000_000, 0, 1);
    expect(c.final).toBe(12_000_000);
    const g = compound(10_000_000, 0, 12, 1);
    expect(Math.round(g.final)).toBe(11_268_250);
    expect(monthlyForGoal(12_000_000, 0, 0, 12)).toBe(1_000_000);
    expect(monthlyForGoal(1, 5, 0, 12)).toBe(0);
  });
});

describe("dates", () => {
  it("counts", () => {
    expect(daysBetween("2026-01-01", "2026-12-31")).toBe(364);
    expect(workingDays("2026-12-01", "2026-12-07")).toBe(5);
    expect(age("1990-08-31", "2026-03-01")).toEqual({ years: 35, months: 6, days: 1 });
  });
});

describe("dev", () => {
  it("base64 round-trips UTF-8 and URL-safe input", () => {
    expect(base64Encode("Xin chào")).toBe("WGluIGNow6Bv");
    expect(base64Decode("WGluIGNow6Bv")).toBe("Xin chào");
    expect(base64Decode("eyJhIjoxfQ")).toBe('{"a":1}');
  });

  it("decodes a JWT without verifying", () => {
    const jwt = `${base64Encode('{"alg":"HS256"}')}.${base64Encode('{"sub":"u1","exp":1700000000}')}.sig`;
    expect(decodeJwt(jwt)).toMatchObject({ header: { alg: "HS256" }, payload: { sub: "u1" }, exp: 1700000000 });
    expect(() => decodeJwt("nope")).toThrow();
  });

  it("json, hash, timestamps", async () => {
    expect(formatJson('{"a":[1,2]}')).toBe('{\n  "a": [\n    1,\n    2\n  ]\n}');
    expect(await digest("SHA-256", "abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(fromTimestamp("1700000000")?.toISOString()).toBe("2023-11-14T22:13:20.000Z");
    expect(fromTimestamp("1700000000000")?.toISOString()).toBe("2023-11-14T22:13:20.000Z");
    expect(fromTimestamp("x")).toBeNull();
  });

  it("cidr", () => {
    expect(cidr("192.168.1.10/24")).toEqual({
      network: "192.168.1.0", broadcast: "192.168.1.255", netmask: "255.255.255.0",
      first: "192.168.1.1", last: "192.168.1.254", hosts: 254, prefix: 24,
    });
    expect(cidr("10.0.0.0/31")?.hosts).toBe(2);
    expect(cidr("10.0.0.300/24")).toBeNull();
  });

  it("cron next runs", () => {
    const from = new Date(2026, 11, 2, 9, 30); // Wed 2/12/2026 09:30 local
    const every15 = cronNext("*/15 * * * *", from, 3)!;
    expect(every15.map((d) => d.getMinutes())).toEqual([45, 0, 15]);
    const weekdays8 = cronNext("0 8 * * 1-5", from, 3)!;
    expect(weekdays8.map((d) => [d.getDate(), d.getHours()])).toEqual([[3, 8], [4, 8], [7, 8]]);
    const firstOfMonth = cronNext("0 0 1 * *", from, 2)!;
    expect(firstOfMonth.map((d) => [d.getMonth() + 1, d.getDate()])).toEqual([[1, 1], [2, 1]]);
    expect(cronNext("61 * * * *", from)).toBeNull();
    expect(cronNext("* * *", from)).toBeNull();
  });
});

import { parseAmount } from "@/components/tools/ui";

describe("parseAmount", () => {
  it("reads Vietnamese and English number styles", () => {
    expect(parseAmount("1.234.567")).toBe(1234567);
    expect(parseAmount("1,234,567")).toBe(1234567);
    expect(parseAmount("120.000")).toBe(120000);
    expect(parseAmount("8,5")).toBe(8.5);
    expect(parseAmount("8.5")).toBe(8.5);
    expect(parseAmount("1.234,5")).toBe(1234.5);
    expect(Number.isNaN(parseAmount(""))).toBe(true);
  });
});
