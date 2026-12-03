"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import { askNotifyPermission, canNotify } from "@/components/focus/alarm";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectNative } from "@/components/ui/select";
import { PRESETS, snapMinutes, type PomodoroSettings, type PresetKey } from "@/lib/focus/timer";
import { cn } from "@/lib/utils";

export function PomodoroSettingsDialog({
  open,
  settings,
  cityDurations,
  onSave,
  onClose,
}: {
  open: boolean;
  settings: PomodoroSettings;
  /** Focus City on: the focus length is one of these (the same choice as the duration chips). */
  cityDurations?: readonly number[];
  onSave: (s: PomodoroSettings) => void;
  onClose: () => void;
}) {
  const t = useTranslations("focus.pomodoro.settings");
  const [draft, setDraft] = useState(settings);
  const [permission, setPermission] = useState<string>("default");

  useEffect(() => {
    if (!open) return;
    setDraft(settings);
    setPermission(canNotify() ? Notification.permission : "unsupported");
  }, [open, settings]);

  const num = (key: "focus" | "shortBreak" | "longBreak" | "longEvery", min: number, max: number) => (
    <Input
      id={`pomo-${key}`}
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      value={draft[key]}
      onChange={(e) => {
        const v = Number(e.target.value);
        setDraft({ ...draft, [key]: Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : min });
      }}
    />
  );
  const activePreset = (Object.keys(PRESETS) as PresetKey[]).find(
    (k) =>
      PRESETS[k].focus === draft.focus &&
      PRESETS[k].shortBreak === draft.shortBreak &&
      PRESETS[k].longBreak === draft.longBreak,
  );

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-1">
          {cityDurations ? null : (
            <div className="flex flex-wrap gap-2">
              {(Object.keys(PRESETS) as PresetKey[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setDraft({ ...draft, ...PRESETS[k] })}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-sm",
                    activePreset === k ? "border-primary bg-primary/10 text-primary" : "border-border text-foreground hover:bg-muted",
                  )}
                >
                  {t(`presets.${k}`, PRESETS[k])}
                </button>
              ))}
            </div>
          )}
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="pomo-focus">{t("focus")}</Label>
              {cityDurations ? (
                <SelectNative
                  aria-label={t("focus")}
                  value={String(snapMinutes(draft.focus, cityDurations))}
                  onValueChange={(v) => setDraft({ ...draft, focus: Number(v) })}
                >
                  {cityDurations.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </SelectNative>
              ) : (
                num("focus", 1, 180)
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pomo-shortBreak">{t("shortBreak")}</Label>
              {num("shortBreak", 1, 60)}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pomo-longBreak">{t("longBreak")}</Label>
              {num("longBreak", 1, 90)}
            </div>
          </div>
          <p className="-mt-2 text-xs text-muted-foreground">
            {t("minutesHint")}
            {cityDurations ? ` ${t("cityFocusHint")}` : ""}
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="pomo-longEvery">{t("longEvery")}</Label>
            {num("longEvery", 2, 8)}
          </div>
          <div className="space-y-2 text-sm text-foreground">
            {(["autoStartBreaks", "autoStartFocus", "sound"] as const).map((k) => (
              <label key={k} className="flex items-center gap-2">
                <input type="checkbox" checked={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.checked })} />
                {t(k)}
              </label>
            ))}
          </div>
          {permission !== "unsupported" ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 text-sm">
              <span className="text-muted-foreground">
                {permission === "granted" ? t("notifyOn") : permission === "denied" ? t("notifyBlocked") : t("notifyAsk")}
              </span>
              {permission === "default" ? (
                <Button size="sm" variant="outline" onClick={async () => setPermission(await askNotifyPermission())}>
                  {t("notifyAllow")}
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button
            type="button"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
          >
            {t("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
