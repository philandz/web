import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DatePicker } from "@/components/ui/date-picker";
import { todayYmd } from "@/lib/date/calendar";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => "vi",
}));

afterEach(cleanup);

const input = () => screen.getByLabelText("Ngày");

/** Holds the value like a real form does. */
function Controlled({ onChange }: { onChange: (v: string) => void }) {
  const [value, setValue] = useState("");
  return (
    <DatePicker
      aria-label="Ngày"
      value={value}
      onChange={(v) => {
        setValue(v);
        onChange(v);
      }}
    />
  );
}

describe("DatePicker", () => {
  it("shows the stored date as day/month/year", () => {
    render(<DatePicker aria-label="Ngày" value="2026-11-05" onChange={() => {}} />);
    expect(input()).toHaveValue("05/11/2026");
  });

  it("reads a typed date when the field is left", () => {
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    fireEvent.focus(input());
    fireEvent.change(input(), { target: { value: "20/11/2026" } });
    fireEvent.blur(input());
    expect(onChange).toHaveBeenCalledWith("2026-11-20");
    expect(input()).toHaveValue("20/11/2026");
  });

  it("understands words and Enter", () => {
    const onChange = vi.fn();
    render(<DatePicker aria-label="Ngày" value="" onChange={onChange} />);
    fireEvent.focus(input());
    fireEvent.change(input(), { target: { value: "hôm nay" } });
    fireEvent.keyDown(input(), { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith(todayYmd());
  });

  it("flags text that is not a date and keeps the old value", () => {
    const onChange = vi.fn();
    render(<DatePicker aria-label="Ngày" value="2026-11-05" onChange={onChange} />);
    fireEvent.focus(input());
    fireEvent.change(input(), { target: { value: "31/02/2026" } });
    fireEvent.blur(input());
    expect(onChange).not.toHaveBeenCalled();
    expect(input()).toHaveAttribute("aria-invalid", "true");
  });

  it("refuses dates outside the allowed range", () => {
    const onChange = vi.fn();
    render(<DatePicker aria-label="Ngày" value="" onChange={onChange} max="2026-11-20" />);
    fireEvent.focus(input());
    fireEvent.change(input(), { target: { value: "21/11/2026" } });
    fireEvent.blur(input());
    expect(onChange).not.toHaveBeenCalled();
    expect(input()).toHaveAttribute("aria-invalid", "true");
  });

  it("restores the value when a required date is emptied, clears it when clearable", () => {
    const onChange = vi.fn();
    const { unmount } = render(<DatePicker aria-label="Ngày" value="2026-11-05" onChange={onChange} />);
    fireEvent.focus(input());
    fireEvent.change(input(), { target: { value: "" } });
    fireEvent.blur(input());
    expect(onChange).not.toHaveBeenCalled();
    expect(input()).toHaveValue("05/11/2026");
    unmount();

    render(<DatePicker aria-label="Ngày" value="2026-11-05" onChange={onChange} clearable />);
    fireEvent.focus(input());
    fireEvent.change(input(), { target: { value: "" } });
    fireEvent.blur(input());
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("picks a day from the calendar", () => {
    const onChange = vi.fn();
    render(<DatePicker aria-label="Ngày" value="2026-11-05" onChange={onChange} />);
    fireEvent.click(screen.getByLabelText("open"));
    const day = document.querySelector('[data-ymd="2026-11-18"]') as HTMLButtonElement;
    fireEvent.click(day);
    expect(onChange).toHaveBeenCalledWith("2026-11-18");
  });
});
