#!/usr/bin/env bun
/**
 * Package import hygiene (roadmap Phase 3 exit criterion): no app aliases (`@/…`), no Next.js (`next`,
 * `next/*`), no Hono, no Astryx in published package sources. Hosts inject these through props/slots.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = join(import.meta.dir, "../..");
const BANNED: Array<[RegExp, string]> = [
  [/^@\//, "app alias @/"],
  [/^next($|\/)/, "next / next/*"],
  [/^hono($|\/)/, "hono"],
  [/^@astryxdesign\//, "@astryxdesign/* (belongs in @pagekitjs/editor-astryx)"],
];
const SPEC = /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|^\s*import\s+)["']([^"']+)["']/gm;

function* walk(dir: string): Generator<string> {
  for (const e of readdirSync(dir)) {
    if (e === "node_modules" || e === "dist") continue;
    const p = join(dir, e);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (/\.(c|m)?[jt]sx?$/.test(e)) yield p;
  }
}

const problems: string[] = [];
let files = 0;
for (const pkg of readdirSync(join(ROOT, "packages"))) {
  const src = join(ROOT, "packages", pkg, "src");
  try { statSync(src); } catch { continue; }
  for (const file of walk(src)) {
    files++;
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(SPEC)) {
      const spec = m[1]!;
      const hit = BANNED.find(([re]) => re.test(spec));
      if (hit) {
        const line = text.slice(0, m.index).split("\n").length;
        problems.push(`${relative(ROOT, file)}:${line}  "${spec}"  (${hit[1]})`);
      }
    }
  }
}
if (problems.length) {
  console.error(`✗ banned imports in packages:\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
console.log(`✓ check-imports: ${files} package source files, no @/, next/*, hono or astryx imports`);
