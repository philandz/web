import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import enFocus from "@/locales/en/focus.json";

import { CityMap, canPlace } from "./city-map";

afterEach(cleanup);

const b = (id: string, x: number, y: number, key = "townhouse", w = 1, d = 1) => ({
  id,
  x,
  y,
  template_key: key,
  group_key: "home",
  tier: 2,
  seed: 1,
  width: w,
  depth: d,
});

describe("CityMap", () => {
  it("lists buildings for keyboard users and selects with Enter", () => {
    const onSelect = vi.fn();
    render(
      <NextIntlClientProvider locale="en" messages={{ focus: enFocus }} timeZone="UTC">
        <CityMap buildings={[b("a", 0, 0), b("b", 1, 0)]} labelOf={(x) => `Building ${x.id}`} onSelect={onSelect} />
      </NextIntlClientProvider>,
    );
    expect(screen.getByRole("group", { name: "City map, 2 buildings" })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("button", { name: "Building b" }), { key: "Enter" });
    expect(onSelect).toHaveBeenCalledWith("b");
  });

  it("places like the server: free lots inside one block", () => {
    const taken = new Set(["0,0", "1,0"]);
    expect(canPlace(taken, 0, 0, 1, 1)).toBe(false);
    expect(canPlace(taken, 2, 0, 1, 1)).toBe(true);
    expect(canPlace(taken, 2, 1, 2, 1)).toBe(false); // crosses the road at x = 3
    expect(canPlace(taken, 0, 1, 2, 2)).toBe(true);
    expect(canPlace(taken, -3, -3, 2, 2)).toBe(true);
  });
});
