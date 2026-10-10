// Fails if any built pagekit CSS selector escapes `.pagekit__root` (roadmap §13.9).
import { Glob } from "bun";
import postcss, { type Rule } from "postcss";

const SCOPE = ".pagekit__root";
const SKIP_AT = new Set(["keyframes", "-webkit-keyframes", "property", "font-face"]);
const errors: string[] = [];
let files = 0;

for await (const file of new Glob("packages/*/dist/**/*.css").scan()) {
  files++;
  const css = await Bun.file(file).text();
  // Regression guard (Phase 0 finding): a misplaced @import silently dropped the token defaults.
  if (file.endsWith("styles.css") && !/\.pagekit__root\s*\{[^}]*--pagekit-color-bg/.test(css)) {
    errors.push(`${file}: token defaults (--pagekit-*) missing on .pagekit__root`);
  }
  const root = postcss.parse(css, { from: file });
  root.walkRules((rule: Rule) => {
    let p = rule.parent;
    while (p && p.type !== "root") {
      if (p.type === "atrule" && SKIP_AT.has((p as { name: string }).name)) return;
      p = p.parent;
    }
    for (const sel of rule.selectors) {
      const s = sel.trim();
      if (!s.startsWith(SCOPE)) errors.push(`${file}: unscoped selector "${s}"`);
      if (s.includes(`${SCOPE} ${SCOPE}`)) errors.push(`${file}: double prefix "${s}"`);
      if (/\._Puck|#frame-root/.test(s)) errors.push(`${file}: Puck selector wrapped "${s}"`);
    }
  });
}

if (errors.length) {
  console.error(errors.join("\n"));
  console.error(`\ncheck-css-scope: ${errors.length} problem(s)`);
  process.exit(1);
}
console.log(`check-css-scope: ${files} file(s) OK`);
