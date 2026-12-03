import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import enDashboard from "@/locales/en/dashboard.json";
import viDashboard from "@/locales/vi/dashboard.json";

import { SkinPicker } from "./skin-picker";

afterEach(cleanup);

function renderPicker(locale: "en" | "vi", onPick = vi.fn()) {
  render(
    <NextIntlClientProvider locale={locale} messages={{ dashboard: locale === "en" ? enDashboard : viDashboard }} timeZone="UTC">
      <SkinPicker value="almanac" dark={false} onPick={onPick} />
    </NextIntlClientProvider>,
  );
  return onPick;
}

describe("SkinPicker", () => {
  it("lists the 13 themes in 5 groups with the current one pressed", () => {
    renderPicker("en");
    expect(screen.getAllByRole("button")).toHaveLength(13);
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(5);
    expect(screen.getByRole("button", { name: /Almanac/ })).toHaveAttribute("aria-pressed", "true");
  });
  it("picks a theme by its Vietnamese name", () => {
    const onPick = renderPicker("vi");
    fireEvent.click(screen.getByRole("button", { name: /Đêm sâu/ }));
    expect(onPick).toHaveBeenCalledWith("deep-night");
  });
});
