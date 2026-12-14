"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { base64Decode, base64Encode, cidr, cronNext, decodeJwt, digest, formatJson, fromTimestamp } from "@/lib/tools/dev";

import { CopyButton, Field, Stat, TextArea } from "./ui";

/** Every tool takes the page locale, even when it does not need it. */
export type ToolProps = { locale?: string };

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function JsonTool(_props: ToolProps) {
  const t = useTranslations("tools.f");
  const [input, setInput] = useState('{"hello":"xin chào","list":[1,2,3]}');
  const [indent, setIndent] = useState<"2" | "0">("2");
  const out = useMemo(() => {
    try {
      return { ok: true as const, text: formatJson(input, Number(indent)) };
    } catch (e) {
      return { ok: false as const, text: t("invalid", { error: errText(e) }) };
    }
  }, [input, indent, t]);
  return (
    <div className="space-y-3">
      <TextArea id="json-in" label={t("input")} value={input} onChange={(e) => setInput(e.target.value)} />
      <div className="flex items-center justify-between gap-2">
        <SegmentedControl
          value={indent}
          onChange={(v) => setIndent(v as "2" | "0")}
          options={[
            { value: "2", label: t("format") },
            { value: "0", label: t("minify") },
          ]}
        />
        <CopyButton text={out.ok ? out.text : ""} />
      </div>
      <pre className={`max-h-96 overflow-auto rounded-xl border border-border p-3 text-xs ${out.ok ? "" : "text-destructive"}`}>{out.text}</pre>
    </div>
  );
}

export function EncodeTool(_props: ToolProps) {
  const t = useTranslations("tools.f");
  const [kind, setKind] = useState<"base64" | "url">("base64");
  const [dir, setDir] = useState<"enc" | "dec">("enc");
  const [input, setInput] = useState("Xin chào Philandz");
  const out = useMemo(() => {
    try {
      if (kind === "base64") return { ok: true, text: dir === "enc" ? base64Encode(input) : base64Decode(input) };
      return { ok: true, text: dir === "enc" ? encodeURIComponent(input) : decodeURIComponent(input) };
    } catch (e) {
      return { ok: false, text: t("invalid", { error: errText(e) }) };
    }
  }, [kind, dir, input, t]);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <SegmentedControl value={kind} onChange={(v) => setKind(v as "base64" | "url")} options={[{ value: "base64", label: t("base64") }, { value: "url", label: t("url") }]} />
        <SegmentedControl value={dir} onChange={(v) => setDir(v as "enc" | "dec")} options={[{ value: "enc", label: t("encode") }, { value: "dec", label: t("decode") }]} />
      </div>
      <TextArea id="enc-in" label={t("input")} value={input} onChange={(e) => setInput(e.target.value)} />
      <div className="flex justify-end">
        <CopyButton text={out.ok ? out.text : ""} />
      </div>
      <pre className={`max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-xl border border-border p-3 text-xs ${out.ok ? "" : "text-destructive"}`}>{out.text}</pre>
    </div>
  );
}

export function JwtTool(_props: ToolProps) {
  const t = useTranslations("tools.f");
  const [token, setToken] = useState("");
  const decoded = useMemo(() => {
    if (!token.trim()) return null;
    try {
      return { ok: true as const, value: decodeJwt(token) };
    } catch (e) {
      return { ok: false as const, error: errText(e) };
    }
  }, [token]);
  const when = (s?: number) => (s ? new Date(s * 1000).toLocaleString() : "");
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">{t("noVerify")}</p>
      <TextArea id="jwt-in" label={t("token")} value={token} onChange={(e) => setToken(e.target.value)} />
      {decoded?.ok ? (
        <>
          {decoded.value.exp ? <Stat label="exp" value={t("expires", { date: when(decoded.value.exp) })} /> : null}
          {decoded.value.iat ? <Stat label="iat" value={t("issued", { date: when(decoded.value.iat) })} /> : null}
          <p className="text-sm font-medium">{t("header")}</p>
          <pre className="overflow-auto rounded-xl border border-border p-3 text-xs">{JSON.stringify(decoded.value.header, null, 2)}</pre>
          <p className="text-sm font-medium">{t("payload")}</p>
          <pre className="max-h-80 overflow-auto rounded-xl border border-border p-3 text-xs">{JSON.stringify(decoded.value.payload, null, 2)}</pre>
        </>
      ) : decoded ? (
        <p className="text-sm text-destructive">{t("invalid", { error: decoded.error })}</p>
      ) : null}
    </div>
  );
}

const makeUuids = (n: number) => Array.from({ length: Math.max(1, Math.min(100, n)) }, () => crypto.randomUUID());

export function UuidTool(_props: ToolProps) {
  const t = useTranslations("tools.f");
  const [count, setCount] = useState(5);
  const [ids, setIds] = useState<string[]>([]);
  // Generated after mount: crypto.randomUUID is not available during server rendering.
  useEffect(() => setIds(makeUuids(5)), []);
  return (
    <div className="space-y-3">
      <div className="flex items-end gap-2">
        <Field id="uuid-count" label={t("count")} type="number" min={1} max={100} value={count} onChange={(e) => setCount(Number(e.target.value) || 1)} className="w-28" />
        <Button onClick={() => setIds(makeUuids(count))}>{t("generate")}</Button>
        <CopyButton text={ids.join("\n")} />
      </div>
      <pre className="max-h-96 overflow-auto rounded-xl border border-border p-3 font-mono text-xs">{ids.join("\n")}</pre>
    </div>
  );
}

export function TimestampTool(_props: ToolProps) {
  const t = useTranslations("tools.f");
  const [value, setValue] = useState(() => String(Math.floor(Date.now() / 1000)));
  const d = fromTimestamp(value);
  return (
    <div className="space-y-3">
      <div className="flex items-end gap-2">
        <Field id="ts-in" label={t("unix")} value={value} onChange={(e) => setValue(e.target.value)} className="flex-1" />
        <Button variant="outline" onClick={() => setValue(String(Math.floor(Date.now() / 1000)))}>
          {t("now")}
        </Button>
      </div>
      {d ? (
        <div className="space-y-2">
          <Stat label={t("local")} value={d.toLocaleString()} />
          <Stat label={t("utc")} value={d.toUTCString()} />
          <Stat label={t("iso")} value={d.toISOString()} mono />
          <Stat label="ms" value={String(d.getTime())} mono />
        </div>
      ) : (
        <p className="text-sm text-destructive">{t("invalid", { error: value })}</p>
      )}
    </div>
  );
}

export function HashTool(_props: ToolProps) {
  const t = useTranslations("tools.f");
  const [text, setText] = useState("Philandz");
  const [out, setOut] = useState<Record<string, string>>({});
  useEffect(() => {
    let live = true;
    Promise.all((["SHA-1", "SHA-256", "SHA-512"] as const).map(async (a) => [a, await digest(a, text)] as const)).then(
      (pairs) => live && setOut(Object.fromEntries(pairs)),
    );
    return () => {
      live = false;
    };
  }, [text]);
  return (
    <div className="space-y-3">
      <TextArea id="hash-in" label={t("text")} value={text} onChange={(e) => setText(e.target.value)} />
      {Object.entries(out).map(([algo, hex]) => (
        <div key={algo} className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">{algo}</span>
            <CopyButton text={hex} />
          </div>
          <pre className="whitespace-pre-wrap break-all rounded-lg bg-muted/60 p-2 font-mono text-xs">{hex}</pre>
        </div>
      ))}
    </div>
  );
}

export function CidrTool(_props: ToolProps) {
  const t = useTranslations("tools.f");
  const [input, setInput] = useState("192.168.1.10/24");
  const info = cidr(input);
  return (
    <div className="space-y-3">
      <Field id="cidr-in" label={t("cidrInput")} value={input} onChange={(e) => setInput(e.target.value)} />
      {info ? (
        <div className="grid gap-2 sm:grid-cols-2">
          <Stat label={t("network")} value={`${info.network}/${info.prefix}`} mono />
          <Stat label={t("netmask")} value={info.netmask} mono />
          <Stat label={t("broadcast")} value={info.broadcast} mono />
          <Stat label={t("hosts")} value={info.hosts.toLocaleString()} />
          <Stat label={t("range")} value={`${info.first} – ${info.last}`} mono />
        </div>
      ) : (
        <p className="text-sm text-destructive">{t("invalid", { error: input })}</p>
      )}
    </div>
  );
}

export function CronTool(_props: ToolProps) {
  const t = useTranslations("tools.f");
  const [expr, setExpr] = useState("0 8 * * 1-5");
  const runs = cronNext(expr, new Date());
  return (
    <div className="space-y-3">
      <Field id="cron-in" label={t("cronInput")} value={expr} onChange={(e) => setExpr(e.target.value)} className="font-mono" />
      {runs ? (
        <div className="space-y-1">
          <p className="text-sm font-medium">{t("nextRuns")}</p>
          {runs.map((d) => (
            <Stat key={d.getTime()} label={d.toLocaleDateString(undefined, { weekday: "long" })} value={d.toLocaleString()} />
          ))}
        </div>
      ) : (
        <p className="text-sm text-destructive">{t("invalid", { error: expr })}</p>
      )}
    </div>
  );
}
