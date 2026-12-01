"use client";

import * as PopoverPrimitive from "@radix-ui/react-popover";
import { CalendarDays } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Calendar } from "@/components/ui/calendar";
import { PopoverContent } from "@/components/ui/popover";
import { addDays, formatDmy, inBounds, parseTypedDate, todayYmd, type Ymd } from "@/lib/date/calendar";
import { cn } from "@/lib/utils";

export interface DatePickerProps {
  /** "YYYY-MM-DD", or "" for no date. */
  value: string;
  onChange: (value: string) => void;
  min?: Ymd | null;
  max?: Ymd | null;
  /** Show a "clear" shortcut; without it the date is required. */
  clearable?: boolean;
  /** Hide the "today / yesterday" shortcuts (e.g. for far-future dates). */
  hideShortcuts?: boolean;
  /** Show lunar days in the calendar (ADR-0004). */
  lunar?: boolean;
  size?: "sm" | "md";
  id?: string;
  name?: string;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  className?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
}

/**
 * Date field used everywhere in Philand: type it ("20/11", "hôm qua", …) or pick it
 * from the calendar. Always shows day/month/year, whatever the browser language.
 */
export const DatePicker = React.forwardRef<HTMLInputElement, DatePickerProps>(function DatePicker(
  {
    value,
    onChange,
    min,
    max,
    clearable = false,
    hideShortcuts = false,
    lunar = false,
    size = "md",
    id,
    name,
    disabled,
    required,
    placeholder,
    className,
    "aria-label": ariaLabel,
    "aria-invalid": ariaInvalid,
  },
  ref
) {
  const t = useTranslations("common.calendar");
  const [open, setOpen] = React.useState(false);
  const [text, setText] = React.useState(formatDmy(value));
  const [editing, setEditing] = React.useState(false);
  const [invalid, setInvalid] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  React.useImperativeHandle(ref, () => inputRef.current as HTMLInputElement);

  // Follow outside changes while the person is not typing.
  React.useEffect(() => {
    if (!editing) setText(formatDmy(value));
  }, [value, editing]);

  function commit(next: string) {
    setInvalid(false);
    setText(formatDmy(next));
    if (next !== value) onChange(next);
  }

  /** Reads what was typed; keeps it (marked invalid) when it is not a usable date. */
  function commitTyped() {
    setEditing(false);
    const raw = text.trim();
    if (!raw) {
      if (clearable) commit("");
      else {
        setText(formatDmy(value));
        setInvalid(false);
      }
      return;
    }
    const parsed = parseTypedDate(raw);
    if (parsed && inBounds(parsed, min, max)) commit(parsed);
    else setInvalid(true);
  }

  function pick(ymd: string) {
    commit(ymd);
    setOpen(false);
    inputRef.current?.focus();
  }

  const today = todayYmd();
  const shortcuts = hideShortcuts
    ? []
    : [
        { key: "today", ymd: today },
        { key: "yesterday", ymd: addDays(today, -1) },
      ].filter((s) => inBounds(s.ymd, min, max));

  const height = size === "sm" ? "h-8 text-xs" : "h-10 text-sm";

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Anchor asChild>
        <div
          className={cn(
            "flex w-full items-center rounded-lg border border-input bg-background transition-colors",
            "focus-within:border-primary focus-within:ring-1 focus-within:ring-ring",
            (invalid || ariaInvalid) && "border-destructive focus-within:border-destructive",
            disabled && "cursor-not-allowed opacity-50",
            height,
            className
          )}
          data-testid="date-picker"
        >
          <input
            ref={inputRef}
            id={id}
            name={name}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={text}
            placeholder={placeholder ?? t("placeholder")}
            disabled={disabled}
            required={required}
            aria-label={ariaLabel}
            aria-invalid={invalid || ariaInvalid || undefined}
            title={invalid ? t("invalid") : undefined}
            onFocus={() => setEditing(true)}
            onChange={(e) => {
              setText(e.target.value);
              setInvalid(false);
            }}
            onBlur={commitTyped}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitTyped();
              } else if (e.key === "ArrowDown" && e.altKey) {
                e.preventDefault();
                setOpen(true);
              }
            }}
            className={cn(
              "min-w-0 flex-1 bg-transparent tabular-nums text-foreground outline-none placeholder:text-muted-foreground",
              size === "sm" ? "px-2" : "px-3"
            )}
          />
          <PopoverPrimitive.Trigger asChild>
            <button
              type="button"
              disabled={disabled}
              aria-label={t("open")}
              className={cn(
                "flex h-full shrink-0 items-center justify-center rounded-r-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                size === "sm" ? "w-7" : "w-9"
              )}
            >
              <CalendarDays className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} />
            </button>
          </PopoverPrimitive.Trigger>
        </div>
      </PopoverPrimitive.Anchor>
      <PopoverContent align="start" sideOffset={6} className="p-0" onOpenAutoFocus={(e) => e.preventDefault()}>
        <Calendar value={value || null} onSelect={pick} min={min} max={max} lunar={lunar} autoFocus />
        {shortcuts.length || clearable ? (
          <div className="flex items-center gap-1 border-t border-border px-3 py-2">
            {shortcuts.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => pick(s.ymd)}
                className="rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10"
              >
                {t(s.key)}
              </button>
            ))}
            {clearable && value ? (
              <button
                type="button"
                onClick={() => pick("")}
                className="ml-auto rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {t("clear")}
              </button>
            ) : null}
          </div>
        ) : null}
      </PopoverContent>
    </PopoverPrimitive.Root>
  );
});
