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
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(path.join(dir, d.name)).map((f) => path.join(d.name, f)) : [d.name]));
const isSchemaEntry = (f: string) => f === "schema.js" || f.endsWith("/schema.js") || f.endsWith(".schema.js");
/** `skipSchema` drops `schema.js` / `*.schema.js`. Those bytes are budgeted by `check:schema`, not the eager UI total. */
const js = (pkg: string, exclude: string[] = [], skipSchema = false) =>
  files(dist(pkg)).filter((f) => f.endsWith(".js") && !exclude.includes(f) && !(skipSchema && isSchemaEntry(f))).reduce((n, f) => n + gz(path.join(dist(pkg), f)), 0);

const KB = 1024;
const budgets: Array<[string, number, number]> = [
  ["@pagekitjs/blocks styles.css", gz(path.join(dist("blocks"), "styles.css")), 12 * KB],
  ["@pagekitjs/fields styles.css", gz(path.join(dist("fields"), "styles.css")), 12 * KB],
  // #27: the motion island is lazy (loaded only without scroll-timeline support or for opt-in springs); the eager
  // cost of motion is the MotionRuntime detector (~0.6 kB gz). `motion` itself is an external dependency.
  // Schema modules are omitted here (check:schema). Splitting them out of the render files dropped the eager total.
  ["@pagekitjs/blocks JS (eager)", js("blocks", ["motion-runtime.js"], true), 32 * KB],
  ["@pagekitjs/blocks motion-runtime.js (lazy)", gz(path.join(dist("blocks"), "motion-runtime.js")), 2 * KB],
  // Counted recursively since Phase 7 (builtin/ was previously skipped); per-file gzip overstates a bundled total.
  // 40 → 44 kB for fields v2 (#25): box-model spacing, slider, switch, icon segmented, effect rows (~+4 kB gz).
  // 44 → 45 kB when #27 (animation field shell) met #29 (rich-text field shell): 44.6 kB combined; both editors stay lazy.
  // 45 → 46 kB: image field preview (click to replace, X to clear) and the accept option live in the eager field; the modal stays lazy.
  // 46 → 47 kB: action field (#70) — a select of host actions plus an optional URL. Eager because defaultFields registers it.
  // Schema modules are omitted here (check:schema). The action input stays in this total.
  ["@pagekitjs/fields JS (eager)", js("fields", ["code-editor.js", "media-modal.js", "link-picker.js", "animation-editor.js", "rich-text-editor.js"], true), 47 * KB],
  ["@pagekitjs/fields code-editor.js (lazy)", gz(path.join(dist("fields"), "code-editor.js")), 3 * KB],
  ["@pagekitjs/fields link-picker.js (lazy)", gz(path.join(dist("fields"), "link-picker.js")), 3 * KB],
  ["@pagekitjs/fields animation-editor.js (lazy)", gz(path.join(dist("fields"), "animation-editor.js")), 4 * KB],
  // #29: Tiptap itself is a dependency (shared with Puck's richtext, external); this is our toolbar + config.
  ["@pagekitjs/fields rich-text-editor.js (lazy)", gz(path.join(dist("fields"), "rich-text-editor.js")), 5 * KB],
  ["@pagekitjs/fields media-modal.js (lazy)", gz(path.join(dist("fields"), "media-modal.js")), 8 * KB],
  // Phase 7: every shipped stylesheet and the editor have budgets too.
  ["@pagekitjs/blocks styles.important.css", gz(path.join(dist("blocks"), "styles.important.css")), 12 * KB],
  ["@pagekitjs/blocks styles.no-preflight.css", gz(path.join(dist("blocks"), "styles.no-preflight.css")), 11 * KB],
  ["@pagekitjs/editor styles.css", gz(path.join(dist("editor"), "styles.css")), 10 * KB],
  // 40 → 41 kB for #27: canvas motion preview (pause while editing, header toggle, replay of the selected block).
  // 41 → 42 kB for #70: host adapters on the editor (metadata, field context, media fallback).
  ["@pagekitjs/editor JS (eager)", js("editor", ["theme/ThemePanel.js", "preview/HostPreview.js"]), 42 * KB],
  ["@pagekitjs/editor theme/ThemePanel.js (lazy)", gz(path.join(dist("editor"), "theme/ThemePanel.js")), 6 * KB],
  // #70 phase 3: host preview iframe is lazy (loaded only when `<PageEditor preview>` is set).
  ["@pagekitjs/editor preview/HostPreview.js (lazy)", gz(path.join(dist("editor"), "preview/HostPreview.js")), 3 * KB],
  ["@pagekitjs/render JS", js("render"), 3 * KB],
];
let bad = 0;
for (const [name, size, max] of budgets) {
  const ok = size <= max;
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "OVER"} ${name}: ${(size / KB).toFixed(1)} kB gz (budget ${(max / KB).toFixed(0)} kB)`);
}
if (bad) process.exit(1);
