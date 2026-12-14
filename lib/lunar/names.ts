import { addDays } from "@/lib/date/calendar";

import { toLunar, type LunarDate } from "./index";

const STEMS = ["Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý"];
const BRANCHES = ["Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi"];
const MONTHS_VI = ["Giêng", "Hai", "Ba", "Tư", "Năm", "Sáu", "Bảy", "Tám", "Chín", "Mười", "Mười Một", "Chạp"];

/** Can chi of a lunar year: 2026 → "Bính Ngọ". */
export function canChi(year: number): string {
  return `${STEMS[(year + 6) % 10]} ${BRANCHES[(year + 8) % 12]}`;
}

/** "Mười", "Mười Một", "Chạp", "Giêng"…; a leap month adds "nhuận". */
export function lunarMonthNameVi(l: Pick<LunarDate, "month" | "isLeap">): string {
  const name = MONTHS_VI[l.month - 1] ?? String(l.month);
  return l.isLeap ? `${name} nhuận` : name;
}

/** "Mùng 1" to "Mùng 10", then the number. */
export function lunarDayVi(day: number): string {
  return day <= 10 ? `Mùng ${day}` : String(day);
}

/** The next solar day (after `ymd`) that is the first of a lunar month, with that month. */
export function nextNewMoon(ymd: string): { ymd: string; lunar: LunarDate } | null {
  for (let i = 1; i <= 31; i++) {
    const d = addDays(ymd, i);
    const l = toLunar(d);
    if (!l) return null;
    if (l.day === 1) return { ymd: d, lunar: l };
  }
  return null;
}
