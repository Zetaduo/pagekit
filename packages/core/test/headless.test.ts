import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  PagekitMissingImplementationError,
  actionValueSchema,
  componentSchema,
  createPagekit,
  defineComponent,
  defineComponentSchema,
  defineField,
  defineFieldSchema,
  exportSchema,
  fieldSchema,
  parseSchemaDocument,
  resolveLink,
  runAction,
  validatePage,
} from "../src";

const HeroSchema = defineComponentSchema<{ title: string }>({
  name: "Hero",
  label: "Hero",
  category: "marketing",
  version: 2,
  migrations: { 2: (p: Record<string, unknown>) => ({ ...p, title: p.heading ?? p.title }) },
  fields: { title: { type: "text" } },
  defaultProps: { title: "Hello" },
});
const heroRender = () => null as never;

const colorSchema = defineFieldSchema<string>({
  type: "color",
  label: "Color",
  defaultValue: "",
  value: z.string(),
  serverTransform: (v) => v.toUpperCase(),
});

describe("schema / implementation split", () => {
  it("builds a kit from a schema plus a render map", () => {
    const kit = createPagekit({ schema: { components: [HeroSchema] }, components: { Hero: heroRender } });
    expect(kit.editorConfig.components.Hero!.label).toBe("Hero");
    expect(kit.editorConfig.components.Hero!.defaultProps).toEqual({ title: "Hello" });
    expect(kit.renderConfig.components.Hero!.render).toBe(heroRender);
    expect(kit.versions).toEqual({ Hero: 2 });
    expect(kit.migrations.Hero![2]!({ heading: "Old" })).toMatchObject({ title: "Old" });
    expect(kit.adapters.link).toBeTypeOf("object");
    expect(kit.adapters.theme.tokens).toBeTypeOf("function");
    expect(kit.schemaDocument.schemaVersion).toBe(1);
    expect(kit.schemaDocument.components[0]).toMatchObject({ name: "Hero", version: 2, defaultProps: { title: "Hello" } });
  });

  it("keeps defineComponent() presets working and lets a map replace one render", () => {
    const Hero = defineComponent({ ...HeroSchema, render: () => null as never });
    const Mine = () => null as never;
    const kit = createPagekit({ presets: [{ components: [Hero] }], components: { Hero: Mine } });
    expect(kit.renderConfig.components.Hero!.render).toBe(Mine);
    expect(kit.editorConfig.components.Hero!.fields).toMatchObject({ title: { type: "text" } });
    expect(componentSchema(Hero)).not.toHaveProperty("render");
    expect(componentSchema(Hero).fields).toMatchObject({ title: { type: "text" } });
  });

  it("throws when a schema component has no implementation", () => {
    expect(() => createPagekit({ schema: { components: [HeroSchema] } })).toThrow(PagekitMissingImplementationError);
    try {
      createPagekit({ schema: { components: [HeroSchema] } });
    } catch (e) {
      expect(e).toBeInstanceOf(PagekitMissingImplementationError);
      expect((e as PagekitMissingImplementationError).missing).toEqual(["Hero"]);
      expect((e as Error).message).toMatch(/components: \{ Hero: YourHero \}/);
    }
  });

  it("warns when an implementation has no schema and does not register it", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const kit = createPagekit({ components: { Orphan: () => null as never } });
    expect(kit.editorConfig.components.Orphan).toBeUndefined();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('no schema for component "Orphan"'));
    warn.mockRestore();
  });

  it("accepts a map of full components (custom blocks keep working)", () => {
    const Note = defineComponent<{ text: string }>({ name: "Note", fields: { text: { type: "text" } }, defaultProps: { text: "" }, render: () => null as never });
    const kit = createPagekit({ components: { Note } });
    expect(kit.meta("Note")?.label).toBe("Note");
    expect(kit.renderConfig.components.Note!.render).toBe(Note.render);
  });

  it("validates stored values from a field schema that has no editor UI", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const Box = defineComponentSchema<{ tone: string }>({ name: "Box", fields: { tone: { type: "color" } as never }, defaultProps: { tone: "ok" } });
    const kit = createPagekit({
      schema: { components: [Box], fields: [colorSchema] },
      components: { Box: () => null as never },
      unknownFieldTypes: "ignore",
    });
    expect(warn).not.toHaveBeenCalled();
    expect(kit.fields.get("color")?.render).toBeUndefined();
    expect(kit.fields.get("color")?.value).toBe(colorSchema.value);
    expect(kit.serverTransforms.Box!.tone!("ab")).toBe("AB");
    const bad = await validatePage({ root: { props: {} }, content: [{ type: "Box", props: { id: "b", tone: 1 } }] } as never, kit);
    expect(bad.map((i) => i.message).join(" ")).toMatch(/string|Expected/i);
    const good = await validatePage({ root: { props: {} }, content: [{ type: "Box", props: { id: "b", tone: "red" } }] } as never, kit);
    expect(good).toEqual([]);
    warn.mockRestore();
  });

  it("warns when an editor kit has a field schema and no input", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    createPagekit({ schema: { fields: [colorSchema] } });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('no editor implementation for field "color"'));
    warn.mockRestore();
  });

  it("attaches a field input from the fields map and warns on an input with no schema", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const Input = () => null;
    const kit = createPagekit({ schema: { fields: [colorSchema] }, fields: { color: Input, mystery: () => null } });
    expect(kit.fields.get("color")?.render).toBe(Input);
    expect(kit.fields.get("mystery")).toBeUndefined();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('no schema for field "mystery"'));
    warn.mockRestore();
  });

  it("strips the editor render from a defineField()", () => {
    const color = defineField<string>({ type: "color", value: z.string(), render: () => null, serverTransform: (v) => v });
    expect(fieldSchema(color)).not.toHaveProperty("render");
    expect(fieldSchema(color).serverTransform).toBe(color.serverTransform);
  });
});

describe("adapters", () => {
  it("calls DataAdapter.load from a schema binding, with mode and signal", async () => {
    const seen: unknown[] = [];
    const signal = new AbortController().signal;
    const Product = defineComponent<{ id: string; product?: string }>({
      name: "Product",
      fields: { id: { type: "text" } },
      defaultProps: { id: "p1" },
      data: { key: "product", args: ["id"], into: "product" },
      resolveData: async ({ props }) => ({ props: { ...props, id: `${props.id}!` } }),
      render: () => null as never,
    });
    const kit = createPagekit({
      components: [Product],
      adapters: {
        data: {
          async load(req, ctx) {
            seen.push({ req, mode: ctx.mode, signal: ctx.signal });
            return `loaded:${req.args?.id}`;
          },
        },
      },
    });
    const resolve = kit.renderConfig.components.Product!.resolveData as (data: { props: Record<string, unknown> }, params: { metadata: Record<string, unknown> }) => Promise<{ props: Record<string, unknown> }>;
    const out = await resolve({ props: { id: "p1" } }, { metadata: { pagekitAdapters: kit.adapters, pagekitMode: "draft", pagekitSignal: signal } });
    expect(out.props).toMatchObject({ id: "p1!", product: "loaded:p1" });
    expect(seen).toEqual([{ req: { component: "Product", key: "product", props: { id: "p1" }, args: { id: "p1" } }, mode: "draft", signal }]);
  });

  it("drops unsafe hrefs returned by a custom LinkAdapter", () => {
    const kit = createPagekit({
      adapters: { link: { resolve: (value) => ({ href: value?.href ?? "javascript:alert(1)" }) } },
    });
    expect(resolveLink({ href: "javascript:alert(1)" }, kit.adapters).href).toBe("#");
    expect(resolveLink({ href: "/pricing" }, kit.adapters).href).toBe("/pricing");
    expect(resolveLink(undefined, kit.adapters).href).toBe("#");
    expect(resolveLink(null, createPagekit().adapters).href).toBe("");
  });

  it("runs an action through the host adapter", async () => {
    const ran: unknown[] = [];
    const kit = createPagekit({
      adapters: { action: { list: () => [], async run(action) { ran.push(action); } } },
    });
    await runAction({ type: "checkout", id: "cart" }, kit.adapters, { mode: "published" });
    expect(ran).toEqual([{ type: "checkout", id: "cart" }]);
    expect(actionValueSchema.safeParse({ type: "nope" }).success).toBe(false);
    expect(actionValueSchema.safeParse({ type: "navigate", href: "/pricing" }).success).toBe(true);
  });
});

describe("schema document", () => {
  it("is JSON-safe and round-trips through parseSchemaDocument", () => {
    const kit = createPagekit({
      schema: { components: [HeroSchema], fields: [colorSchema] },
      components: { Hero: heroRender },
      unknownFieldTypes: "ignore",
    });
    const doc = exportSchema({ components: kit.editorConfig.components as never, versions: kit.versions, fields: kit.fields });
    const parsed = parseSchemaDocument(JSON.parse(JSON.stringify(doc)));
    expect(parsed.components.map((c) => c.name)).toEqual(["Hero"]);
    expect(parsed.fields.map((f) => f.type)).toEqual(["color"]);
    expect(parsed.fields[0]!.value).toMatchObject({ type: "string" });
    expect(JSON.stringify(parsed)).not.toContain("function");
  });
});
