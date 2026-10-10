// Builds the docs site into dist/: markdown pages (site.ts) + TypeDoc API reference (dist/api).
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { $ } from "bun";
import { CSS, layout, PAGES, renderMarkdown } from "./site";

const root = path.resolve(import.meta.dirname, "../..");
const dist = path.join(import.meta.dirname, "dist");
await rm(dist, { recursive: true, force: true });
for (const page of PAGES) {
  const md = await readFile(path.join(root, page.src), "utf8");
  const out = path.join(dist, page.out);
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, layout(page, renderMarkdown(md, page)));
}
await writeFile(path.join(dist, "site.css"), CSS);
await $`bunx typedoc --logLevel Warn`.cwd(import.meta.dirname);
console.log(`docs: ${PAGES.length} pages + API reference → ${path.relative(root, dist)}`);
