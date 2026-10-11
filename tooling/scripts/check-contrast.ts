/**
 * WCAG AA check for the editor UI tokens (DESIGN.md §2): 4.5:1 for text roles, 3:1 for control borders and the
 * accent (focus ring / selection) on the surfaces they sit on, in light AND dark. Reads tooling/tokens/editor-ui.css.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

const css = readFileSync(path.join(import.meta.dirname, "../tokens/editor-ui.css"), "utf8");
function block(selector: string): Record<string, string> {
  const i = css.indexOf(selector);
  if (i < 0) throw new Error(`missing ${selector}`);
  const body = css.slice(css.indexOf("{", i) + 1, css.indexOf("}", i));
  return Object.fromEntries([...body.matchAll(/--pagekit-ui-([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1]!, m[2]!.toLowerCase()]));
}
const light = block(":root {");
const dark = { ...light, ...block(':root[data-theme="dark"]') };

const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
};
export const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m) as [number, number];
  return (x + 0.05) / (y + 0.05);
};

const TEXT: Array<[string, string[]]> = [
  ["text", ["panel", "subtle", "raised", "canvas", "sunken"]],
  ["text-secondary", ["panel", "subtle", "raised", "sunken"]],
  ["text-tertiary", ["panel", "raised", "sunken"]],
  ["accent-text", ["panel", "raised"]],
  ["on-accent", ["accent-strong"]],
  ["on-primary", ["primary"]],
  ["danger", ["panel"]],
];
const UI: Array<[string, string[]]> = [
  ["border-input", ["panel"]],
  ["accent", ["panel", "subtle", "sunken"]],
];

let failed = 0;
for (const [theme, t] of [["light", light], ["dark", dark]] as const) {
  for (const [rules, min] of [[TEXT, 4.5], [UI, 3]] as const) {
    for (const [fg, bgs] of rules) {
      for (const bg of bgs) {
        const r = ratio(t[fg]!, t[bg]!);
        const ok = r >= min;
        if (!ok) failed++;
        if (!ok || process.argv.includes("--verbose")) console.log(`${ok ? "ok  " : "FAIL"} ${theme} ${fg} on ${bg}: ${r.toFixed(2)} (min ${min})`);
      }
    }
  }
}
if (failed) {
  console.error(`check-contrast: ${failed} pair(s) below WCAG AA`);
  process.exit(1);
}
console.log("check-contrast: editor UI tokens meet WCAG AA (light + dark)");
