import {
  Binary,
  Braces,
  CalendarRange,
  Calculator,
  Clock,
  Fingerprint,
  Hash,
  KeyRound,
  Landmark,
  Moon,
  Network,
  PiggyBank,
  Repeat,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";

/** The /tools catalogue (Life OS M5.2). Components load per group, on demand. */
export type ToolGroup = "finance" | "time" | "dev";

export interface ToolMeta {
  id: string;
  group: ToolGroup;
  icon: LucideIcon;
  /** Extra words for search (both languages). */
  keywords: string;
}

export const TOOLS: ToolMeta[] = [
  { id: "loan", group: "finance", icon: Landmark, keywords: "vay lãi trả nợ loan mortgage amortization" },
  { id: "compound", group: "finance", icon: TrendingUp, keywords: "lãi kép đầu tư compound interest invest" },
  { id: "savings", group: "finance", icon: PiggyBank, keywords: "tiết kiệm mục tiêu savings goal" },
  { id: "fx", group: "finance", icon: Calculator, keywords: "tỉ giá đổi tiền usd currency exchange" },
  { id: "lunar", group: "time", icon: Moon, keywords: "âm lịch dương lịch lunar solar tết" },
  { id: "dates", group: "time", icon: CalendarRange, keywords: "ngày tuổi khoảng cách days between age" },
  { id: "json", group: "dev", icon: Braces, keywords: "json format pretty" },
  { id: "encode", group: "dev", icon: Binary, keywords: "base64 url encode decode" },
  { id: "jwt", group: "dev", icon: KeyRound, keywords: "jwt token decode" },
  { id: "uuid", group: "dev", icon: Fingerprint, keywords: "uuid guid id" },
  { id: "timestamp", group: "dev", icon: Clock, keywords: "timestamp unix epoch time" },
  { id: "hash", group: "dev", icon: Hash, keywords: "hash sha sha256 checksum" },
  { id: "cidr", group: "dev", icon: Network, keywords: "cidr subnet ip netmask mạng" },
  { id: "cron", group: "dev", icon: Repeat, keywords: "cron schedule lịch chạy" },
];

export const TOOL_GROUPS: ToolGroup[] = ["finance", "time", "dev"];

export function findTool(id: string): ToolMeta | undefined {
  return TOOLS.find((t) => t.id === id);
}

/** Case- and accent-insensitive match on name, description and keywords. */
export function matchTool(tool: ToolMeta, query: string, label: string): boolean {
  const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").toLowerCase();
  const q = norm(query.trim());
  if (!q) return true;
  return norm(`${label} ${tool.keywords} ${tool.id}`).includes(q);
}
