/**
 * Spike (d): does "use client" survive our builds?
 * - Vite 8 (Rolldown) library mode with preserveModules + rollup-preserve-directives (editor/blocks/fields).
 * - tsdown 0.23 with unbundle: true (headless packages) — exercised on a fixture, since no headless
 *   package is a client module today.
 */
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "../../..");
const startsWithUseClient = (code: string): boolean => /^\s*(?:\/\/[^\n]*\n|\/\*[\s\S]*?\*\/\s*)*["']use client["']/.test(code);

function srcFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile() && /\.tsx?$/.test(e.name) && !e.name.endsWith(".d.ts"))
    .map((e) => path.join(e.parentPath, e.name));
}

describe("Vite library build preserves per-module directives", () => {
  for (const pkg of ["editor", "blocks", "fields"]) {
    it(`@pagekitjs/${pkg}`, () => {
      const pkgDir = path.join(root, "packages", pkg);
      for (const file of srcFiles(path.join(pkgDir, "src"))) {
        const rel = path.relative(path.join(pkgDir, "src"), file).replace(/\.tsx?$/, ".js");
        const out = path.join(pkgDir, "dist", rel);
        expect(existsSync(out), `${out} missing (preserveModules)`).toBe(true);
        expect(startsWithUseClient(readFileSync(out, "utf8")), rel).toBe(startsWithUseClient(readFileSync(file, "utf8")));
      }
    });
  }

  it("editor really has client modules (guards against a vacuous pass)", () => {
    const src = srcFiles(path.join(root, "packages/editor/src")).filter((f) => startsWithUseClient(readFileSync(f, "utf8")));
    expect(src.length).toBeGreaterThan(0);
  });
});

describe("tsdown unbundle preserves per-module directives", () => {
  it("keeps 'use client' on client modules only, in ESM and CJS", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "pk-tsdown-"));
    cpSync(path.join(import.meta.dirname, "../fixtures/directives"), dir, { recursive: true });
    writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "fx", type: "module" }));
    // tsdown 0.23 needs a modern runtime (Promise.withResolvers); run it on Bun like our package builds do.
    execFileSync("bun", ["--bun", path.join(root, "node_modules/tsdown/dist/run.mjs")], { cwd: dir, stdio: "pipe" });
    const read = (f: string) => readFileSync(path.join(dir, "dist", f), "utf8");
    expect(startsWithUseClient(read("client.js"))).toBe(true);
    expect(startsWithUseClient(read("client.cjs"))).toBe(true);
    expect(startsWithUseClient(read("server.js"))).toBe(false);
    expect(startsWithUseClient(read("index.js"))).toBe(false);
  });
});
