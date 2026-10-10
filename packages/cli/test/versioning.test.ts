import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import ts from "typescript";
import { afterAll, describe, expect, it } from "vitest";
import { createPagekit, defineComponent } from "@pagekitjs/core";
import { memoryStorage } from "@pagekitjs/persistence";
import { describeReport, generate, importLegacy, loadExport, migrateAll } from "../src/api";

const TMP = path.join(import.meta.dirname, ".tmp-v");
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

function typecheck(dir: string, files: string[]): string[] {
  const program = ts.createProgram(files.map((f) => path.join(dir, f)), {
    strict: true, noEmit: true, jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
    target: ts.ScriptTarget.ES2022, skipLibCheck: true, allowImportingTsExtensions: true,
  });
  return ts.getPreEmitDiagnostics(program).map((d) => `${d.file ? path.basename(d.file.fileName) : ""}: ${ts.flattenDiagnosticMessageText(d.messageText, "\n")}`);
}

describe("typed Register", () => {
  it("generated registry augments Register; PagekitData/PagekitNode are typed (incl. extended preset props)", async () => {
    const cwd = await fixture({
      "pagekit.config.json": JSON.stringify({ register: { extend: ["@pagekitjs/blocks#BasicBlocksProps"] } }),
      "src/pagekit/blocks/promo/index.tsx": "export default function Promo(p: { title: string; count?: number }) { return null; }\n",
      "src/pagekit/blocks/promo/component.yaml": "fields:\n  title: { type: text }\n  count: { type: number }\n",
      "src/use.ts": [
        'import "./pagekit/pagekit.generated";',
        'import type { PagekitData, PagekitNode } from "@pagekitjs/core";',
        'const ok: PagekitData = { root: { props: {} }, content: [{ type: "Promo", props: { id: "h", title: "x", count: 1 } }, { type: "Heading", props: { id: "g", text: "t", level: "h2", size: "md", align: "left" } }] };',
        "export function title(n: PagekitNode) { if (n.type === \"Promo\") { const t: string | undefined = n.props.title; return t; } return null; }",
        "// @ts-expect-error unknown component type",
        'const badType: PagekitNode = { type: "Nope", props: { id: "x" } };',
        "// @ts-expect-error wrong prop type",
        'const badProp: PagekitNode = { type: "Promo", props: { id: "x", title: 3 } };',
        "export { ok, badType, badProp };",
      ].join("\n"),
    });
    await generate({ cwd });
    expect(typecheck(cwd, ["src/use.ts"])).toEqual([]);
  }, 60_000);

  it("register: false leaves Register alone", async () => {
    const cwd = await fixture({
      "pagekit.config.json": JSON.stringify({ register: false }),
      "src/pagekit/blocks/hero/index.tsx": "export default function Hero() { return null; }\n",
    });
    const r = await generate({ cwd });
    const { readFile } = await import("node:fs/promises");
    expect(await readFile(r.config.out, "utf8")).not.toContain("interface Register");
  });
});

const Hero = defineComponent({ name: "Hero", version: 2, migrations: { 2: (p) => ({ ...p, heading: p.title }) }, fields: { heading: { type: "text" } }, render: (() => null) as never });
const kit = createPagekit({ components: [Hero] });

describe("pagekit migrate (migrateAll)", () => {
  it("dry run reports; real run saves migrated drafts with versions; second run is a no-op", async () => {
    const storage = memoryStorage();
    const a = await storage.create({ title: "A", slug: "a", data: { root: { props: {} }, content: [{ type: "Hero", props: { id: "h", title: "T" } }, { type: "Gone", props: { id: "g" } }] } as never });
    await storage.publish(a.id, 1);
    const b = await storage.create({ title: "B", slug: "b" });
    await storage.saveDraft(b.id, { data: b.draft, components: { Hero: 2 } }, 1);

    const dry = await migrateAll({ storage, kit, dryRun: true });
    expect(dry.changed).toBe(1);
    expect(describeReport(dry.pages.find((p) => p.id === a.id)!.report)).toBe("Hero v1→v2 (2 nodes); missing: Gone");
    expect((await storage.get(a.id))!.revision).toBe(2);

    const real = await migrateAll({ storage, kit });
    expect(real.failed).toEqual([]);
    const after = (await storage.get(a.id))!;
    expect(after).toMatchObject({ revision: 3, components: { Hero: 2 }, updatedBy: "pagekit migrate" });
    expect(after.draft.content[0]!.props).toMatchObject({ heading: "T" });
    expect(after.published!.data.content[0]!.props).not.toHaveProperty("heading"); // live snapshot untouched (migrated on read)
    expect((await migrateAll({ storage, kit })).pages.filter((p) => p.written)).toEqual([]);
  });

  it("loadExport reads default/named exports and calls factories", async () => {
    const cwd = await fixture({
      "s.mjs": 'import { memoryStorage } from "@pagekitjs/persistence"; export default () => memoryStorage();\n',
      "k.mjs": "export const kit = { versions: {} };\n",
      "e.mjs": "throw new Error('boom');\n",
    });
    expect(typeof (await loadExport<{ list: unknown }>("s.mjs", ["storage"], cwd)).list).toBe("function");
    expect(await loadExport("k.mjs", ["kit"], cwd)).toEqual({ versions: {} });
    await expect(loadExport("k.mjs", ["nope"], cwd).catch(() => loadExport("e.mjs", ["x"], cwd))).rejects.toThrow(/could not import/);
    await expect(loadExport("k.mjs", ["nope"], cwd)).rejects.toThrow(/no default export or "nope"/);
  });
});

describe("pagekit import (importLegacy)", () => {
  it("imports legacy payloads (renames, zones → slots), keeps the legacy live version published", async () => {
    const Section = defineComponent({ name: "Section", fields: { content: { type: "slot" } }, render: (() => null) as never });
    const k = createPagekit({ components: [Hero, Section] });
    const dir = await fixture({
      "home.json": JSON.stringify({
        settings: { title: "Home", slug: "/" },
        puckData: { root: { title: "Home" }, content: [{ type: "Wrapper", props: { id: "w" } }], zones: { "w:inner": [{ type: "Banner", props: { id: "b", title: "Hi" } }] } },
        published: { root: { props: {} }, content: [{ type: "Banner", props: { id: "b", title: "Live" } }] },
      }),
    });
    const storage = memoryStorage();
    const r = await importLegacy({ storage, kit: k, dir, importer: { components: { Wrapper: "Section", Banner: "Hero" }, zonesToSlots: { Wrapper: { inner: "content" } } } });
    expect(r).toHaveLength(1);
    const page = (await storage.get(r[0]!.id!))!;
    expect(page.meta).toMatchObject({ title: "Home", slug: "home" });
    expect(page.draft.content[0]).toMatchObject({ type: "Section", props: { content: [{ type: "Hero", props: { heading: "Hi" } }] } });
    expect(page.published!.data.content[0]).toMatchObject({ type: "Hero", props: { heading: "Live" } });
    expect(page.components).toEqual({ Hero: 2, Section: 1 });
    expect(r[0]!.notes).toEqual(expect.arrayContaining(["component Wrapper → Section", "zone w:inner → Wrapper.content"]));
  });
});
