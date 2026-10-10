/**
 * Bundle/CSS size budgets (gzip) for the UI packages (roadmap Phase 6b exit criterion; Phase 7 tightens them).
 * Run after `turbo build`. JS totals exclude lazy chunks, which are budgeted on their own.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";

const root = path.join(import.meta.dirname, "../..");
const gz = (f: string) => gzipSync(readFileSync(f)).length;
const dist = (pkg: string) => path.join(root, "packages", pkg, "dist");
const js = (pkg: string, exclude: string[] = []) =>
  readdirSync(dist(pkg)).filter((f) => f.endsWith(".js") && !exclude.includes(f)).reduce((n, f) => n + gz(path.join(dist(pkg), f)), 0);

const KB = 1024;
const budgets: Array<[string, number, number]> = [
  ["@pagekit/blocks styles.css", gz(path.join(dist("blocks"), "styles.css")), 12 * KB],
  ["@pagekit/fields styles.css", gz(path.join(dist("fields"), "styles.css")), 12 * KB],
  ["@pagekit/blocks JS (all modules)", js("blocks"), 32 * KB],
  ["@pagekit/fields JS (eager)", js("fields", ["code-editor.js"]), 32 * KB],
  ["@pagekit/fields code-editor.js (lazy)", gz(path.join(dist("fields"), "code-editor.js")), 3 * KB],
];
let bad = 0;
for (const [name, size, max] of budgets) {
  const ok = size <= max;
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "OVER"} ${name}: ${(size / KB).toFixed(1)} kB gz (budget ${(max / KB).toFixed(0)} kB)`);
}
if (bad) process.exit(1);
