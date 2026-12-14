import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ProgressBar } from "./progress-bar";

afterEach(cleanup);

describe("ProgressBar", () => {
  it("draws no pace mark unless asked", () => {
    render(<ProgressBar spent={42} planned={100} label="Nhà" />);
    expect(screen.getByRole("progressbar", { name: "Nhà" })).toHaveAttribute("aria-valuenow", "42");
    expect(screen.queryByTestId("pace-mark")).toBeNull();
  });
  it("puts the pace mark where spend should be today", () => {
    render(<ProgressBar spent={42} planned={100} label="Nhà" pace={30} className="mt-2" />);
    const mark = screen.getByTestId("pace-mark");
    expect(mark.style.left).toBe("calc(30% - 1px)");
    expect(screen.getByRole("progressbar").className).not.toContain("mt-2");
    expect(mark.parentElement?.className).toContain("mt-2");
  });
});
