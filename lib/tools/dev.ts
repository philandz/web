/** Small developer tools for /tools (Life OS M5.4). Everything runs in the browser. */

export function base64Encode(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}

/** Accepts standard and URL-safe Base64, with or without padding. Throws on bad input. */
export function base64Decode(b64: string): string {
  const clean = b64.trim().replace(/-/g, "+").replace(/_/g, "/").replace(/\s+/g, "");
  const padded = clean + "===".slice((clean.length + 3) % 4);
  const bin = atob(padded);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

export interface DecodedJwt {
  header: unknown;
  payload: unknown;
  /** Seconds since epoch, when the payload has them. */
  exp?: number;
  iat?: number;
}

/** Decodes without verifying the signature. Throws when it is not a JWT. */
export function decodeJwt(token: string): DecodedJwt {
  const parts = token.trim().split(".");
  if (parts.length < 2) throw new Error("not a JWT");
  const header = JSON.parse(base64Decode(parts[0]));
  const payload = JSON.parse(base64Decode(parts[1])) as Record<string, unknown>;
  return {
    header,
    payload,
    exp: typeof payload.exp === "number" ? payload.exp : undefined,
    iat: typeof payload.iat === "number" ? payload.iat : undefined,
  };
}

export function formatJson(text: string, indent = 2): string {
  return JSON.stringify(JSON.parse(text), null, indent);
}

export async function digest(algo: "SHA-1" | "SHA-256" | "SHA-512", text: string): Promise<string> {
  const buf = await crypto.subtle.digest(algo, new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Unix seconds or milliseconds → ISO; picks ms for values beyond year 33658 in seconds. */
export function fromTimestamp(value: string): Date | null {
  const n = Number(value.trim());
  if (!Number.isFinite(n)) return null;
  const msValue = Math.abs(n) >= 1e12 ? n : n * 1000;
  const d = new Date(msValue);
  return Number.isNaN(d.getTime()) ? null : d;
}

// -- IPv4 CIDR -------------------------------------------------------------------------------

export interface CidrInfo {
  network: string;
  broadcast: string;
  netmask: string;
  first: string;
  last: string;
  hosts: number;
  prefix: number;
}

const toInt = (ip: string): number | null => {
  const parts = ip.trim().split(".");
  if (parts.length !== 4) return null;
  let n = 0;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p) || Number(p) > 255) return null;
    n = n * 256 + Number(p);
  }
  return n;
};
const toIp = (n: number) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join(".");

/** "192.168.1.10/24" → network facts. /31 and /32 follow RFC 3021 (no network/broadcast loss). */
export function cidr(input: string): CidrInfo | null {
  const [ip, p] = input.trim().split("/");
  const addr = toInt(ip ?? "");
  const prefix = p === undefined ? 32 : Number(p);
  if (addr === null || !Number.isInteger(prefix) || prefix < 0 || prefix > 32) return null;
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const network = (addr & mask) >>> 0;
  const broadcast = (network | (~mask >>> 0)) >>> 0;
  const size = 2 ** (32 - prefix);
  const small = prefix >= 31;
  return {
    network: toIp(network),
    broadcast: toIp(broadcast),
    netmask: toIp(mask),
    first: toIp(small ? network : network + 1),
    last: toIp(small ? broadcast : broadcast - 1),
    hosts: small ? size : size - 2,
    prefix,
  };
}

// -- cron (5 fields) -------------------------------------------------------------------------

const FIELDS: [number, number][] = [
  [0, 59], // minute
  [0, 23], // hour
  [1, 31], // day of month
  [1, 12], // month
  [0, 6], // day of week (0 = Sunday; 7 also means Sunday)
];

function parseField(src: string, [min, max]: [number, number], dow: boolean): Set<number> | null {
  const out = new Set<number>();
  for (const part of src.split(",")) {
    const m = /^(\*|\d+(?:-\d+)?)(?:\/(\d+))?$/.exec(part);
    if (!m) return null;
    const step = m[2] ? Number(m[2]) : 1;
    if (step < 1) return null;
    let [a, b] = m[1] === "*" ? [min, max] : m[1].split("-").map(Number);
    if (b === undefined) b = m[2] ? (dow ? 6 : max) : a;
    if (dow && a === 7) a = 0;
    if (dow && b === 7) b = 6;
    if (a < min || b > (dow ? 7 : max) || a > b) return null;
    for (let v = a; v <= b; v += step) out.add(dow && v === 7 ? 0 : v);
  }
  return out;
}

/** The next `count` run times (local time) of a 5-field cron, after `from`. Null when invalid. */
export function cronNext(expr: string, from: Date, count = 5): Date[] | null {
  const parts = expr.trim().split(/\s+/);
  if (parts.length !== 5) return null;
  const sets = parts.map((p, i) => parseField(p, FIELDS[i], i === 4));
  if (sets.some((s) => s === null)) return null;
  const [mins, hours, doms, months, dows] = sets as Set<number>[];
  const domAny = parts[2] === "*";
  const dowAny = parts[4] === "*";
  const out: Date[] = [];
  const t = new Date(from.getTime());
  t.setSeconds(0, 0);
  t.setMinutes(t.getMinutes() + 1);
  // At most ~4 years of minutes are scanned day by day.
  for (let guard = 0; out.length < count && guard < 1500; guard++) {
    const dayOk =
      months.has(t.getMonth() + 1) &&
      (domAny && dowAny
        ? true
        : domAny
          ? dows.has(t.getDay())
          : dowAny
            ? doms.has(t.getDate())
            : doms.has(t.getDate()) || dows.has(t.getDay()));
    if (dayOk) {
      for (let h = t.getHours(); h < 24 && out.length < count; h++) {
        if (!hours.has(h)) continue;
        for (let mi = h === t.getHours() ? t.getMinutes() : 0; mi < 60 && out.length < count; mi++) {
          if (mins.has(mi)) out.push(new Date(t.getFullYear(), t.getMonth(), t.getDate(), h, mi));
        }
      }
    }
    t.setDate(t.getDate() + 1);
    t.setHours(0, 0, 0, 0);
  }
  return out;
}
