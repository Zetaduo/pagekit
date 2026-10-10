import { describe, expect, it } from "vitest";
import { createPagekit, defineComponent, defineField, dropMissingComponents, findMissingComponents, migratePage, migratePageWithReport, transformAtPath, validatePage, type PageEnvelope } from "../src";

const Hero = defineComponent({
  name: "Hero",
  version: 3,
  migrations: {
    2: (p) => ({ ...p, heading: p.title, title: undefined }),
    3: (p) => ({ ...p, align: p.align ?? "center" }),
  },
  fields: { heading: { type: "text" }, body: { type: "slot" } },
  render: () => <div />,
});
const Text = defineComponent({ name: "Text", version: 2, migrations: { 2: (p) => ({ ...p, text: String(p.text).trim() }) }, fields: { text: { type: "text" } }, render: () => <p /> });
const kit = createPagekit({ components: [Hero, Text] });

const env = (draft: unknown, components: Record<string, number> = {}, published?: PageEnvelope["published"]): PageEnvelope =>
  ({ id: "p", schemaVersion: 1, puck: "0.23.0", components, meta: { title: "P", slug: "p" }, draft, revision: 4, updatedAt: "2026-01-01T00:00:00.000Z", ...(published ? { published } : {}) }) as PageEnvelope;

const old = {
  root: { props: {} },
  content: [{ type: "Hero", props: { id: "h", title: "Hi", body: [{ type: "Text", props: { id: "t", text: "  nested  " } }] } }],
};

describe("migratePage", () => {
  it("runs component migrations in order, into slots, and records the kit versions", () => {
    const { page, report } = migratePageWithReport(env(old), kit);
    const hero = page.draft.content[0]!;
    expect(hero.props).toMatchObject({ id: "h", heading: "Hi", align: "center" });
    expect((hero.props.body as Array<{ props: { text: string } }>)[0]!.props.text).toBe("nested");
    expect(page.components).toEqual({ Hero: 3, Text: 2 });
    expect(report).toMatchObject({ changed: true, components: { Hero: { from: 1, to: 3, nodes: 1 }, Text: { from: 1, to: 2, nodes: 1 } }, missing: [] });
  });

  it("is idempotent and a no-op on current pages (same object back)", () => {
    const once = migratePage(env(old), kit);
    const twice = migratePageWithReport(once, kit);
    expect(twice.report.changed).toBe(false);
    expect(twice.page).toBe(once);
  });

  it("starts from the recorded version (no double migration)", () => {
    const at2 = env({ root: { props: {} }, content: [{ type: "Hero", props: { id: "h", heading: "Kept", title: "should stay" } }] }, { Hero: 2 });
    const p = migratePage(at2, kit);
    expect(p.draft.content[0]!.props).toMatchObject({ heading: "Kept", title: "should stay", align: "center" });
  });

  it("migrates the published snapshot from ITS versions, independently of the draft", () => {
    const draft = { root: { props: {} }, content: [{ type: "Hero", props: { id: "h", heading: "Draft", align: "left" } }] };
    const published = { data: old as never, meta: { title: "P", slug: "p" }, at: "x", revision: 3, components: {} };
    const p = migratePage(env(draft, { Hero: 3, Text: 2 }, published), kit);
    expect(p.draft).toEqual(draft);
    expect(p.published!.data.content[0]!.props).toMatchObject({ heading: "Hi", align: "center" });
    expect(p.published!.components).toEqual({ Hero: 3, Text: 2 });
  });

  it("upgrades pre-envelope (schemaVersion-less) payloads and legacy root shapes via Puck migrate", () => {
    const p = migratePage({ id: "x", meta: { title: "X", slug: "x" }, draft: { root: { title: "Legacy" }, content: [] } }, kit);
    expect(p).toMatchObject({ schemaVersion: 1, revision: 1, components: { Hero: 3, Text: 2 } });
    expect(p.draft.root.props).toMatchObject({ title: "Legacy" });
    expect(migratePageWithReport({ id: "x", meta: { title: "X", slug: "x" }, draft: { root: { title: "Legacy" }, content: [] } }, kit).report).toMatchObject({ envelopeFrom: 0, puck: true });
    expect(() => migratePage({ ...env(old), schemaVersion: 9 }, kit)).toThrow(/schemaVersion 9/);
  });

  it("reports and keeps unknown components; drop/find helpers", () => {
    const data = { root: { props: {} }, content: [{ type: "Gone", props: { id: "g" } }, { type: "Hero", props: { id: "h", heading: "x", body: [{ type: "AlsoGone", props: { id: "a" } }] } }] };
    const { page, report } = migratePageWithReport(env(data, { Hero: 3 }), kit);
    expect(report.missing.sort()).toEqual(["AlsoGone", "Gone"]);
    expect(page.draft.content).toHaveLength(2);
    expect(findMissingComponents(page.draft, kit.renderConfig.components).sort()).toEqual(["AlsoGone", "Gone"]);
    const seen: string[] = [];
    const dropped = dropMissingComponents(page.draft, kit.renderConfig.components, (t) => seen.push(t));
    expect(dropped.content.map((n) => n.type)).toEqual(["Hero"]);
    expect(dropped.content[0]!.props.body).toEqual([]);
    expect(seen.sort()).toEqual(["AlsoGone", "Gone"]);
  });

  it("createPagekit rejects migrations outside 2..version", () => {
    expect(() => createPagekit({ components: [defineComponent({ name: "X", version: 2, migrations: { 3: (p) => p }, render: () => <div /> })] })).toThrow(/between 2 and 2/);
  });
});

describe("validatePage", () => {
  const hex = defineField<string>({
    type: "hex",
    render: () => <div />,
    value: { "~standard": { version: 1, vendor: "test", validate: (v: unknown) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? { value: v } : { issues: [{ message: "Expected #rrggbb" }] }) } },
  });
  const Card = defineComponent({
    name: "Card",
    fields: {
      title: { type: "text", metadata: { pagekit: { required: true, maxLength: 5 } } },
      size: { type: "select", options: [{ label: "S", value: "s" }] },
      n: { type: "number", min: 1, max: 3 },
      tint: { type: "hex" } as never,
      items: { type: "array", max: 1, arrayFields: { color: { type: "hex" } as never } },
      kids: { type: "slot" },
    },
    render: () => <div />,
  });
  for (const mode of ["native", "fallback"] as const) {
    it(`checks rules, options, numbers, custom value schemas (nested) and walks slots [${mode}]`, async () => {
      const k = createPagekit({ components: [Card], fields: [hex], fieldMode: mode });
      const data = {
        root: { props: {} },
        content: [{
          type: "Card",
          props: {
            id: "c", title: "too long", size: "xl", n: 9, tint: "red", items: [{ color: "#000000" }, { color: "nope" }],
            kids: [{ type: "Card", props: { id: "k", title: "", size: "s", n: 2, tint: "#ffffff" } }, { type: "Nope", props: { id: "z" } }],
          },
        }],
      };
      const issues = await validatePage(data as never, k);
      const msgs = issues.map((i) => `${i.path}: ${i.message}`);
      expect(msgs).toEqual(expect.arrayContaining([
        "content[0].props.title: Max 5 characters",
        'content[0].props.size: Not one of the options ("xl")',
        "content[0].props.n: Max 3",
        "content[0].props.tint: Expected #rrggbb",
        "content[0].props.items: At most 1 items",
        "content[0].props.items[1].color: Expected #rrggbb",
        "content[0].props.kids[0].props.title: Required",
      ]));
      expect(msgs.some((m) => m.includes("Nope"))).toBe(false);
      expect((await validatePage(data as never, k, { allowMissing: false })).some((i) => i.message.includes('"Nope"'))).toBe(true);
    });
  }
});

describe("nested serverTransforms", () => {
  it("kit collects paths through arrays/objects and root; transformAtPath applies them", () => {
    const up = defineField<string>({ type: "up", render: () => <div />, serverTransform: (v) => String(v).toUpperCase() });
    const C = defineComponent({
      name: "C",
      fields: { a: { type: "up" } as never, list: { type: "array", arrayFields: { b: { type: "up" } as never, deep: { type: "object", objectFields: { c: { type: "up" } as never } } } }, obj: { type: "object", objectFields: { d: { type: "up" } as never } } },
      render: () => <div />,
    });
    const k = createPagekit({ components: [C], fields: [up], root: { fields: { r: { type: "up" } as never } } as never });
    expect(Object.keys(k.serverTransforms.C!).sort()).toEqual(["a", "list[].b", "list[].deep.c", "obj.d"]);
    expect(Object.keys(k.serverTransforms.root!)).toEqual(["r"]);
    let props: Record<string, unknown> = { a: "x", list: [{ b: "y", deep: { c: "z" } }, { b: undefined }], obj: { d: "w" } };
    for (const [p, fn] of Object.entries(k.serverTransforms.C!)) props = transformAtPath(props, p, fn);
    expect(props).toEqual({ a: "X", list: [{ b: "Y", deep: { c: "Z" } }, { b: undefined }], obj: { d: "W" } });
    const same = { a: undefined };
    expect(transformAtPath(same, "a", () => "no")).toBe(same);
  });
});
