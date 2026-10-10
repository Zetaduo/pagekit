// Copies Steve's original shell files (docs/reference/legacy-shell, the single source) plus local
// sibling stubs into fixtures/legacy-shell/components so they compile against the REAL Puck 0.23 types.
import { cpSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";

const here = path.resolve(import.meta.dirname, "..");
const out = path.join(here, "fixtures/legacy-shell/components");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const dir of [path.resolve(here, "../../docs/reference/legacy-shell"), path.join(here, "fixtures/legacy-shell/local-stubs")]) {
  for (const f of readdirSync(dir)) if (f.endsWith(".tsx") || f.endsWith(".ts")) cpSync(path.join(dir, f), path.join(out, f));
}
console.log(`sync-legacy-shell: ${readdirSync(out).length} files → ${path.relative(here, out)}`);
