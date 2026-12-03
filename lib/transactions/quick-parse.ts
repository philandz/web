import { addDays } from "@/lib/date/calendar";
import { parseVnd } from "@/lib/money/parse-vnd";

export interface QuickParse {
  type: "expense" | "income";
  amount: number | null;
  description: string;
  date: string;
  categoryId: string | null;
}

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d");

// Longest phrases first so "hôm kia" wins over "hôm".
const DAY_WORDS: [string, number][] = [
  ["hom kia", -2],
  ["hom qua", -1],
  ["hom nay", 0],
  ["ngay mai", 1],
  ["yesterday", -1],
  ["today", 0],
];
const INCOME_WORDS = ["thu", "luong", "nhan", "income", "salary"];

/**
 * Reads a one-line entry like "cà phê 45k hôm qua" or "+lương 32tr" (canvas "Ghi giao dịch",
 * ADR-0006). Amount by parseVnd, a day word for the date, a leading "+" or an income word for
 * income, and the category whose name appears in the text. Everything else is the description.
 */
export function quickParse(
  text: string,
  today: string,
  categories: { id: string; name: string; type: "expense" | "income" }[] = [],
): QuickParse {
  let rest = ` ${text.trim()} `;
  let type: QuickParse["type"] = "expense";
  if (/^\s*\+/.test(rest)) {
    type = "income";
    rest = rest.replace(/^\s*\+/, " ");
  }

  let date = today;
  const folded = () => fold(rest);
  for (const [phrase, delta] of DAY_WORDS) {
    const i = folded().indexOf(` ${phrase} `);
    if (i >= 0) {
      date = addDays(today, delta);
      rest = `${rest.slice(0, i)} ${rest.slice(i + phrase.length + 1)}`;
      break;
    }
  }

  let amount: number | null = null;
  const words = rest.trim().split(/\s+/).filter(Boolean);
  const kept: string[] = [];
  for (const w of words) {
    const v: number | null = amount === null && /\d/.test(w) ? parseVnd(w) : null;
    if (v !== null) amount = v;
    else kept.push(w);
  }
  const description = kept.join(" ");
  if (type === "expense" && INCOME_WORDS.includes(fold(kept[0] ?? ""))) type = "income";

  const hay = fold(description);
  const match = categories
    .filter((c) => c.type === type && c.name.trim())
    .sort((a, b) => b.name.length - a.name.length)
    .find((c) => hay.includes(fold(c.name)));
  return { type, amount, description, date, categoryId: match?.id ?? null };
}
