#!/usr/bin/env bun
/**
 * Schema entries must not pull React, editor UI, or host-looking libraries.
 * Walks the built import graph of `@pagekitjs/blocks/schema`, `@pagekitjs/fields/schema`
 * and `@pagekitjs/core/schema` (relative files, plus the React-free core subpaths).
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { gzipSync } from "node:zlib";

const ROOT = join(import.meta.dir, "../..");
const SPEC = /(?:\bfrom\s*|\bimport\s*\(\s*|\bexport\s+[^;]*?\bfrom\s*)["']([^"']+)["']/g;
const BANNED: Array<[RegExp, string]> = [
  [/^react($|\/)/, "react"],
  [/^react-dom($|\/)/, "react-dom"],
  [/^lucide-react($|\/)/, "lucide-react"],
  [/^motion($|\/)/, "motion"],
  [/^@tiptap\//, "@tiptap"],
  [/^@floating-ui\//, "@floating-ui"],
  [/^@puckeditor\//, "@puckeditor (editor runtime)"],
];
/** Core subpaths that are themselves walked. Anything else under @pagekitjs/core loads the barrel. */
const CORE_SUBPATH: Record<string, string> = {
  "@pagekitjs/core/schema": "packages/core/dist/schema.js",
  "@pagekitjs/core/values": "packages/core/dist/values.js",
  "@pagekitjs/core/animation": "packages/core/dist/animation.js",
};
const ALLOWED_EXTERNAL = new Set(["zod"]);

const ENTRIES: Array<{ name: string; file: string; budget: number }> = [
  // defineComponentSchema / defineFieldSchema / action value. Measured ~2.5 kB gz.
  { name: "@pagekitjs/core/schema", file: "packages/core/dist/schema.js", budget: 4 * 1024 },
  // basicBlocks contracts plus the core schema helpers they import. Measured ~12.8 kB gz.
  { name: "@pagekitjs/blocks/schema", file: "packages/blocks/dist/schema.js", budget: 14 * 1024 },
  // defaultFields zod schemas plus the core schema helpers. Measured ~14.0 kB gz.
  { name: "@pagekitjs/fields/schema", file: "packages/fields/dist/schema.js", budget: 16 * 1024 },
];

function resolveRelative(from: string, spec: string): string {
  const base = resolve(dirname(from), spec);
  for (const candidate of [base, `${base}.js`, join(base, "index.js")]) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error(`cannot resolve ${spec} from ${from}`);
}

const problems: string[] = [];

function walk(file: string, via: string, seen: Set<string>): void {
  const abs = resolve(file);
  if (seen.has(abs)) return;
  seen.add(abs);
  if (!existsSync(abs)) {
    problems.push(`${via}: missing ${file}`);
    return;
  }
  const text = readFileSync(abs, "utf8");
  for (const match of text.matchAll(SPEC)) {
    const spec = match[1]!;
    if (spec.startsWith(".")) {
      walk(resolveRelative(abs, spec), `${via} → ${spec}`, seen);
      continue;
    }
    const banned = BANNED.find(([re]) => re.test(spec));
    if (banned) {
      problems.push(`${via}: ${spec} (${banned[1]})`);
      continue;
    }
    const core = CORE_SUBPATH[spec];
    if (core) {
      walk(join(ROOT, core), `${via} → ${spec}`, seen);
      continue;
    }
    if (spec.startsWith("@pagekitjs/core")) {
      problems.push(`${via}: ${spec} (core barrel or non-schema subpath loads React)`);
      continue;
    }
    if (!ALLOWED_EXTERNAL.has(spec)) problems.push(`${via}: unexpected import "${spec}"`);
  }
}

let sizeBad = 0;
for (const entry of ENTRIES) {
  const file = join(ROOT, entry.file);
  if (!existsSync(file)) {
    problems.push(`missing built entry ${entry.file} (run bun run build first)`);
    continue;
  }
  const seen = new Set<string>();
  walk(file, entry.name, seen);
  const files = [...seen];
  const gz = files.reduce((n, f) => n + gzipSync(readFileSync(f)).length, 0);
  const ok = gz <= entry.budget;
  if (!ok) sizeBad++;
  console.log(`${ok ? "ok  " : "OVER"} ${entry.name}: ${(gz / 1024).toFixed(1)} kB gz across ${files.length} files (budget ${(entry.budget / 1024).toFixed(0)} kB)`);
}

if (problems.length || sizeBad) {
  if (problems.length) console.error(`✗ schema graph:\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
console.log(`✓ check-schema: ${ENTRIES.length} schema entries, no React / UI imports`);
