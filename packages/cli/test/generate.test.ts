import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { check, exportedNames, generate, ManifestError, newBlock, newField, validate, watch } from "../src/api";

// Fixtures live inside the package so generated modules can resolve @pagekitjs/core and react.
const TMP = path.join(import.meta.dirname, ".tmp");
afterAll(() => rm(TMP, { recursive: true, force: true }));
async function fixture(files: Record<string, string>): Promise<string> {
  await mkdir(TMP, { recursive: true });
  const dir = await mkdtemp(path.join(TMP, "p-"));
  for (const [rel, content] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(dir, rel)), { recursive: true });
    await writeFile(path.join(dir, rel), content);
  }
  return dir;
}
const COMP = "export default function C(p: { title?: string }) { return null; }\n";
const base = {
  "src/pagekit/blocks/hero/index.tsx": COMP,
  "src/pagekit/blocks/hero/component.yaml": "label: Hero\ncategory: marketing\nfields:\n  title: { type: text, default: Hi }\n  align: { type: radio, options: [{ label: L, value: left }, { label: R, value: right }] }\n  items:\n    type: array\n    fields:\n      label: { type: text }\n  tint: { type: swatch }\n  body: { type: slot, allow: [Hero] }\nhooks:\n  resolveData: hooks#resolveData\n",
  "src/pagekit/blocks/hero/hooks.ts": "export async function resolveData(d: unknown) { return d; }\n",
  "src/pagekit/blocks/call-to-action/index.tsx": COMP,
  "src/pagekit/blocks/call-to-action/component.json": JSON.stringify({ name: "Cta", fields: { on: { type: "toggle" } } }),
  "src/pagekit/blocks/pricing/index.tsx": COMP,
  "src/pagekit/blocks/pricing/component.ts": 'export default { name: "Pricing", fields: { plans: { type: "number" } } };\n',
  "src/pagekit/blocks/note/index.tsx": 'import { defineComponent } from "@pagekitjs/core";\nexport default defineComponent({ name: "Note", render: () => null });\n',
  "src/pagekit/blocks/_wip/index.tsx": COMP,
  "src/pagekit/fields/swatch/index.tsx": 'import { defineField } from "@pagekitjs/core";\nexport default defineField<string>({ type: "swatch", render: () => null });\n',
};

describe("pagekit generate", () => {
  it("discovers YAML/JSON/TS manifests, code-first blocks, hooks and fields/; writes editor + render registries that createPagekit accepts", async () => {
    const cwd = await fixture(base);
    const r = await generate({ cwd });
    expect(r.blocks.map((b) => `${b.name}:${b.manifestKind ?? "code"}`)).toEqual(["Cta:data", "Hero:data", "Note:code", "Pricing:module"]);
    expect(r.fields.map((f) => f.type)).toEqual(["swatch"]);
    expect(r.written.map((f) => path.basename(f))).toEqual(["pagekit.generated.ts", "pagekit.generated.render.ts"]);
    const editor = await readFile(r.config.out, "utf8");
    expect(editor).toContain('import C1 from "./blocks/hero/index";');
    expect(editor).toContain('import * as H1 from "./blocks/hero/hooks";');
    expect(editor).toContain('import M3 from "./blocks/pricing/component";');
    expect(editor).toContain('import F0 from "./fields/swatch/index";');
    // Prop types
    expect(editor).toContain('"Hero": {\n    title: string;\n    align?: "left" | "right";\n    items?: Array<{\n      label: string;\n    }>;\n    tint?: FieldValue<typeof F0>;\n    body: Slot;\n  };');
    expect(editor).toContain('"Cta": {\n    on?: boolean;\n  };');
    const render = await readFile(r.config.renderOut!, "utf8");
    expect(render).not.toContain("fields/swatch");
    expect(render).toContain("fields: [],");

    const { createPagekit } = await import("@pagekitjs/core");
    const ed = await import(r.config.out);
    const kit = createPagekit({ registry: ed.registry });
    expect(Object.keys(kit.editorConfig.components).sort()).toEqual(["Cta", "Hero", "Note", "Pricing"]);
    expect(kit.editorConfig.components.Hero!.defaultProps).toMatchObject({ title: "Hi" });
    expect(typeof kit.editorConfig.components.Hero!.resolveData).toBe("function");
    const rd = await import(r.config.renderOut!);
    expect(Object.keys(createPagekit({ registry: rd.registry, unknownFieldTypes: "ignore" }).renderConfig.components)).toHaveLength(4);

    // Idempotent: nothing rewritten, and --check agrees.
    expect((await generate({ cwd })).written).toEqual([]);
    expect((await check({ cwd })).stale).toEqual([]);
    await writeFile(path.join(cwd, "src/pagekit/blocks/hero/component.yaml"), "label: Hero 2\n");
    expect((await check({ cwd })).stale.map((f) => path.basename(f))).toEqual(["pagekit.generated.ts", "pagekit.generated.render.ts"]);
  });

  it("reports schema and parse errors with file:line", async () => {
    const cwd = await fixture({
      "src/pagekit/blocks/a/index.tsx": COMP,
      "src/pagekit/blocks/a/component.yaml": "label: A\nfields:\n  title:\n    type: select\n    options: []\n",
      "src/pagekit/blocks/b/index.tsx": COMP,
      "src/pagekit/blocks/b/component.yaml": "label: [unclosed\n",
    });
    const e = await validate({ cwd }).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ManifestError);
    const msg = (e as Error).message;
    expect(msg).toMatch(/src\/pagekit\/blocks\/a\/component\.yaml:4:\d+: fields\.title/);
    expect(msg).toMatch(/src\/pagekit\/blocks\/b\/component\.yaml:\d+:\d+: parse error/);
  });

  it("cross-checks: unknown field types, missing hooks exports, duplicate names, missing default export, field folder/type mismatch", async () => {
    const cwd = await fixture({
      "src/pagekit/blocks/a/index.tsx": COMP,
      "src/pagekit/blocks/a/component.yaml": "name: Same\nfields:\n  x:\n    type: nope\n  y: { type: external, fetchList: hooks#list }\nhooks:\n  resolveData: hooks#missing\n",
      "src/pagekit/blocks/a/hooks.ts": "export const other = 1;\n",
      "src/pagekit/blocks/b/index.tsx": "export const C = 1;\n",
      "src/pagekit/blocks/b/component.json": JSON.stringify({ name: "Same" }),
      "src/pagekit/fields/tone/index.tsx": 'export default { type: "colour", render: () => null };\n',
    });
    const msg = String(((await validate({ cwd }).catch((x: unknown) => x)) as Error).message);
    expect(msg).toMatch(/a\/component\.yaml:4:\d+: fields\.x: unknown field type "nope"/);
    expect(msg).toContain('fields.y.fetchList "hooks#list": hooks.ts has no export "list"');
    expect(msg).toContain('hooks.resolveData "hooks#missing": hooks.ts has no export "missing"');
    expect(msg).toContain('duplicate component name "Same"');
    expect(msg).toContain("b/index.tsx: no default export");
    expect(msg).toContain('field type "colour" must match its folder name "tone"');
  });

  it("slot allow names: warning by default, error once knownComponents is declared; config file is honoured", async () => {
    const files = { "src/pagekit/blocks/a/index.tsx": COMP, "src/pagekit/blocks/a/component.yaml": "fields:\n  body: { type: slot, allow: [Heading] }\n" };
    const cwd = await fixture(files);
    expect((await validate({ cwd })).warnings[0]!.message).toContain('unknown component "Heading"');
    await writeFile(path.join(cwd, "pagekit.config.json"), JSON.stringify({ knownComponents: ["Text"], out: "gen/registry.ts" }));
    expect(String(((await validate({ cwd }).catch((x: unknown) => x)) as Error).message)).toContain('unknown component "Heading"');
    await writeFile(path.join(cwd, "pagekit.config.json"), JSON.stringify({ knownComponents: ["Heading"], out: "gen/registry.ts", renderOut: false }));
    const r = await generate({ cwd });
    expect(r.written.map((f) => path.relative(cwd, f))).toEqual([path.join("gen", "registry.ts")]);
  });

  it("exportedNames reads function/const/re-exports", () => {
    expect([...exportedNames("export async function a(){}\nexport const b = 1;\nexport { c, d as e };")].sort()).toEqual(["a", "b", "e", "c"].sort());
  });
});

describe("pagekit new", () => {
  it("scaffolds a block (yaml/json/ts) and a field that generate accepts", async () => {
    const cwd = await fixture({});
    await newBlock("PricingTable", { cwd });
    await newBlock("faq", { cwd, format: "json" });
    await newBlock("team-grid", { cwd, format: "ts" });
    await newField("rating", { cwd });
    await expect(newBlock("faq", { cwd })).rejects.toThrow(/already exists/);
    const r = await generate({ cwd });
    expect(r.blocks.map((b) => b.name)).toEqual(["Faq", "PricingTable", "TeamGrid"]);
    expect(r.fields.map((f) => f.type)).toEqual(["rating"]);
  });
});

describe("pagekit generate --watch", () => {
  it("picks up a new block folder, keeps the last good output on errors, recovers", async () => {
    const cwd = await fixture({ "src/pagekit/blocks/hero/index.tsx": COMP, "src/pagekit/blocks/hero/component.yaml": "label: Hero\n" });
    const errors: unknown[] = [];
    const gens: string[][] = [];
    const w = watch({ cwd, debounceMs: 30, onError: (e) => errors.push(e), onGenerate: (r) => gens.push(r.blocks.map((b) => b.name)) });
    await w.ready;
    const out = path.join(cwd, "src/pagekit/pagekit.generated.ts");
    const until = async (fn: () => Promise<boolean> | boolean) => {
      for (let i = 0; i < 100; i++) { if (await fn()) return; await new Promise((r) => setTimeout(r, 50)); }
      throw new Error("timeout");
    };
    try {
      expect(gens.at(-1)).toEqual(["Hero"]);
      await mkdir(path.join(cwd, "src/pagekit/blocks/pricing"), { recursive: true });
      await writeFile(path.join(cwd, "src/pagekit/blocks/pricing/index.tsx"), COMP);
      await writeFile(path.join(cwd, "src/pagekit/blocks/pricing/component.yaml"), "label: Pricing\n");
      await until(async () => (await readFile(out, "utf8")).includes('"Pricing"'));
      await writeFile(path.join(cwd, "src/pagekit/blocks/pricing/component.yaml"), "label: [broken\n");
      await until(() => errors.length > 0);
      expect(errors[0]).toBeInstanceOf(ManifestError);
      expect(await readFile(out, "utf8")).toContain('"Pricing"'); // last good output kept
      await writeFile(path.join(cwd, "src/pagekit/blocks/pricing/component.yaml"), "label: Plans\n");
      await until(async () => (await readFile(out, "utf8")).includes('"Plans"'));
      await rm(path.join(cwd, "src/pagekit/blocks/pricing"), { recursive: true });
      await until(async () => !(await readFile(out, "utf8")).includes("pricing"));
    } finally {
      w.close();
    }
    expect(existsSync(out)).toBe(true);
  });
});

describe("bin", () => {
  it("validate exits 1 with file:line under plain Node; generate --check exits 1 when stale", async () => {
    const { spawnSync } = await import("node:child_process");
    const bin = path.join(import.meta.dirname, "../dist/bin.js");
    if (!existsSync(bin)) return; // built by `turbo build` before test
    const cwd = await fixture({ "src/pagekit/blocks/a/index.tsx": COMP, "src/pagekit/blocks/a/component.yaml": "fields:\n  x: { type: nope }\n" });
    const v = spawnSync(process.execPath.includes("bun") ? "node" : process.execPath, [bin, "validate"], { cwd, encoding: "utf8" });
    expect(v.status).toBe(1);
    expect(v.stderr).toMatch(/src\/pagekit\/blocks\/a\/component\.yaml:2:\d+: fields\.x: unknown field type "nope"/);
    await writeFile(path.join(cwd, "src/pagekit/blocks/a/component.yaml"), "label: A\n");
    const c = spawnSync("node", [bin, "generate", "--check"], { cwd, encoding: "utf8" });
    expect(c.status).toBe(1);
    expect(spawnSync("node", [bin, "generate"], { cwd, encoding: "utf8" }).status).toBe(0);
    expect(spawnSync("node", [bin, "generate", "--check"], { cwd, encoding: "utf8" }).status).toBe(0);
  }, 30_000);
});
