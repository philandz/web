import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import enCommon from "@/locales/en/common.json";
import enTools from "@/locales/en/tools.json";

import * as dev from "./dev-tools";
import * as finance from "./finance-tools";
import * as time from "./time-tools";

vi.mock("@/components/state/toast-provider", () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));

const wrap = (ui: React.ReactNode) =>
  render(
    <NextIntlClientProvider locale="en" messages={{ tools: enTools, common: enCommon }} timeZone="UTC">
      {ui}
    </NextIntlClientProvider>,
  );

afterEach(cleanup);

describe("every tool renders with its defaults", () => {
  const all: [string, React.ComponentType<{ locale: string }>][] = [
    ["loan", finance.LoanTool],
    ["compound", finance.CompoundTool],
    ["savings", finance.SavingsTool],
    ["fx", finance.FxTool],
    ["lunar", time.LunarTool],
    ["dates", time.DatesTool],
    ["json", dev.JsonTool],
    ["encode", dev.EncodeTool],
    ["jwt", dev.JwtTool],
    ["uuid", dev.UuidTool],
    ["timestamp", dev.TimestampTool],
    ["hash", dev.HashTool],
    ["cidr", dev.CidrTool],
    ["cron", dev.CronTool],
  ];
  for (const [id, Tool] of all) {
    it(id, () => {
      const { container } = wrap(<Tool locale="en" />);
      expect(container.textContent?.length).toBeGreaterThan(0);
      expect(container.textContent).not.toMatch(/Invalid:/);
    });
  }
});

describe("tool behaviour", () => {
  it("loan schedule shows 240 rows for the default", () => {
    wrap(<finance.LoanTool locale="en" />);
    expect(screen.getAllByRole("row")).toHaveLength(241);
  });

  it("lunar converts both ways", () => {
    wrap(<time.LunarTool locale="en" />);
    fireEvent.click(screen.getByText("Lunar → solar"));
    fireEvent.change(screen.getByLabelText("Lunar year"), { target: { value: "2026" } });
    expect(screen.getByText("17/02/2026")).toBeTruthy();
  });

  it("CIDR and hash", async () => {
    wrap(<dev.CidrTool locale="en" />);
    expect(screen.getByText("192.168.1.1 – 192.168.1.254")).toBeTruthy();
    cleanup();
    wrap(<dev.HashTool locale="en" />);
    await waitFor(() => expect(screen.getByText("SHA-256")).toBeTruthy());
  });
});
