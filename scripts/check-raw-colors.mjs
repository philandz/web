#!/usr/bin/env node
// ADR-0006: status and neutral colours come from theme tokens (text-good, bg-warn/10,
// border-border, text-muted-foreground…), never from Tailwind's fixed palette, or a theme
// can't restyle them. Categorical hues (violet, pink, indigo, cyan, lime) stay allowed for
// data that needs many distinct colours. Add `raw-colour-ok` on a line to keep one on purpose.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOTS = ["app", "components", "modules", "lib", "hooks", "providers"];
const FAMILIES = "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|green|emerald|teal|sky|blue|rose";
const RAW = new RegExp(`(?<![\\w-])(?:[a-z0-9-]+:)*(?:text|bg|border|ring|from|to|via|fill|stroke|divide|outline|decoration|placeholder)(?:-[trbl])?-(?:${FAMILIES})-\\d{2,3}(?:/\\d+)?(?![\\w-])`, "g");

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (name === "node_modules" || name.startsWith(".")) continue;
    if (statSync(p).isDirectory()) yield* files(p);
    else if (/\.(tsx?|jsx?)$/.test(name) && !/\.test\./.test(name)) yield p;
  }
}

const hits = [];
for (const root of ROOTS) {
  for (const file of files(root)) {
    readFileSync(file, "utf8").split("\n").forEach((line, i) => {
      if (line.includes("raw-colour-ok")) return;
      for (const m of line.matchAll(RAW)) hits.push(`${file}:${i + 1}  ${m[0]}`);
    });
  }
}

if (hits.length) {
  console.error(`Raw Tailwind colours (use theme tokens, ADR-0006):\n${hits.join("\n")}`);
  process.exit(1);
}
console.log("check:colors ok");
