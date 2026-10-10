import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
describe("@pagekitjs/kit umbrella", () => {
  it("re-exports the same bindings as the scoped packages", async () => {
    for (const m of ["core", "render", "persistence"]) {
      const a = await import(`@pagekitjs/kit/${m}`);
      const b = await import(`@pagekitjs/${m}`);
      expect(Object.keys(a).sort()).toEqual(Object.keys(b).sort());
      for (const k of Object.keys(b)) expect(a[k]).toBe(b[k]);
    }
  }, 30_000); // cold imports of every package are slow on loaded CI runners
  it("every export target exists and CSS entries import the scoped package", () => {
    for (const [sub, t] of Object.entries<string | { default: string; types: string }>(pkg.exports)) {
      const files = typeof t === "string" ? [t] : [t.default, t.types];
      for (const f of files) {
        const src = readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
        if (f.endsWith(".css")) expect(src, sub).toMatch(/^@import "@pagekitjs\/(blocks|editor|fields)\/[\w.-]+\.css";/);
      }
    }
  });
});
