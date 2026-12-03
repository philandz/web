"use client";

import { useEffect, useState } from "react";
import { notFound, useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";

import { DaySheet } from "@/components/home/day-sheet";
import { EmptyState } from "@/components/state/empty-state";
import { ThemePattern } from "@/components/theme/theme-art";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { MoneyAmount } from "@/components/ui/money-amount";
import { ProgressBar } from "@/components/ui/progress-bar";
import { StatTile } from "@/components/ui/stat-tile";
import { isFeatureEnabled } from "@/lib/features";
import { isDarkOnly, isSkinId } from "@/lib/themes/registry";

/**
 * A fixed specimen of the shared components under one theme, for the visual baselines in
 * e2e/life-themes-visual.spec.ts (ADR-0006): /vi/theme-preview?skin=candy&mode=dark. Every value
 * is fixed (no API, no clock), so a screenshot changes only when the theme or a component does.
 * Exists only with the UI refresh flag on.
 */
export default function ThemePreviewPage() {
  const params = useSearchParams();
  const { setTheme } = useTheme();
  const [ready, setReady] = useState(false);
  const skin = params.get("skin") ?? "almanac";
  const dark = params.get("mode") === "dark";

  useEffect(() => {
    if (!isSkinId(skin)) return;
    document.documentElement.setAttribute("data-skin", skin);
    setTheme(dark || isDarkOnly(skin) ? "dark" : "light");
    setReady(true);
  }, [skin, dark, setTheme]);

  if (!isFeatureEnabled("uiRefresh") || !isSkinId(skin)) notFound();

  return (
    <main className="relative isolate min-h-screen p-6" data-ready={ready ? "true" : undefined}>
      <ThemePattern />
      <div className="mx-auto grid max-w-5xl gap-5 md:grid-cols-[15rem_minmax(0,1fr)]">
        <DaySheet ymd="2026-12-03" />
        <section className="surface-panel ui-card space-y-4 rounded-2xl p-5">
          <h1 className="text-2xl font-semibold text-foreground">Chào buổi chiều, Linh</h1>
          <p className="text-sm text-muted-foreground">Không gian: Nhà mình. Tiếng Việt có dấu: ắ ằ ẳ ẵ ặ ơ ư đ Ỹ.</p>
          <div className="flex flex-wrap gap-2">
            <Button>Ghi giao dịch</Button>
            <Button variant="outline">Xem lịch</Button>
            <Button variant="secondary">Chuyển tiền</Button>
            <Button variant="ghost">Huỷ</Button>
            <Button disabled>Đang lưu</Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge>Ngân sách chi tiêu</Badge>
            <Badge variant="secondary">Sổ nợ</Badge>
            <Badge variant="outline">Quỹ nhóm</Badge>
            <span className="text-sm text-good">Đã trả</span>
            <span className="text-sm text-warn">Sắp hết hạn</span>
            <span className="text-sm text-bad">Quá hạn</span>
          </div>
          <label className="block space-y-1.5 text-sm">
            <span className="text-muted-foreground">Mô tả</span>
            <Input defaultValue="Phở bò cho cả nhà" />
          </label>
        </section>
      </div>
      <div className="mx-auto mt-5 grid max-w-5xl gap-5 md:grid-cols-3">
        <StatTile label="Đã chi" value={<MoneyAmount value={-7480000} />} />
        <StatTile label="Còn có thể chi" value={<MoneyAmount value={10520000} sign="neutral" />} hint="478.000 ₫ mỗi ngày" />
        <Card>
          <CardContent className="space-y-2 p-4">
            <p className="text-sm font-medium text-foreground">Chi tiêu gia đình</p>
            <ProgressBar spent={7480000} planned={18000000} pace={30} label="Chi tiêu gia đình" />
            <ProgressBar spent={3920000} planned={6000000} pace={30} label="Ăn uống" />
            <ProgressBar spent={1900000} planned={1500000} label="Đi lại" />
          </CardContent>
        </Card>
      </div>
      <div className="mx-auto mt-5 max-w-5xl">
        <EmptyState scene="empty-tasks" title="Xong hết việc hôm nay" description="Mai có 2 việc. Nghỉ ngơi đi." />
      </div>
    </main>
  );
}
