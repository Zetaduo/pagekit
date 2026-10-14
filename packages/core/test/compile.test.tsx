import { describe, expect, it } from "vitest";
import { parse as parseYaml } from "yaml";
import { compileManifest, composeResolveFields, matchesCondition } from "../src/compile";
import { ComponentManifest } from "../src/manifest";
import { createFieldRegistry, defineField } from "../src/fields";

const Hero = (p: { title: string }) => <h1>{p.title}</h1>;
const image = defineField<{ src: string } | null, { aspect?: string }>({ type: "image", render: () => null });
const ctx = {
  fields: createFieldRegistry([image]),
  presets: { spacing: { type: "object", label: "Spacing", fields: { top: { type: "number", default: 0 }, bottom: { type: "number" } } } },
};

const YAML = `
schemaVersion: 1
name: Hero
label: Hero banner
category: marketing
icon: sparkles
keywords: [banner]
version: 2
fields:
  title: { type: text, default: Hello, contentEditable: true, required: true, maxLength: 80 }
  align: { type: radio, options: [left, center, right], default: center }
  dark: { type: toggle, default: false }
  overlay: { type: number, min: 0, max: 100, visibleWhen: { dark: true } }
  image: { type: image, aspect: "16/9", default: null }
  links:
    type: array
    max: 3
    itemSummary: "{{label}}"
    fields:
      label: { type: text, default: Learn more }
      href: { type: text }
  style: { $preset: spacing }
  content: { type: slot, allow: [Heading] }
  product: { type: external, fetchList: hooks#fetchProducts }
`;

describe("compileManifest (YAML → Puck ComponentConfig)", () => {
  const hooks = { fetchProducts: async () => [{ id: 1 }], migrations: { 2: (p: Record<string, unknown>) => p } };
  const c = compileManifest(parseYaml(YAML), Hero, hooks, ctx) as unknown as Record<string, any>;

  it("carries pagekit metadata", () => {
    expect(c).toMatchObject({ name: "Hero", label: "Hero banner", category: "marketing", icon: "sparkles", version: 2, keywords: ["banner"] });
    expect(c.migrations[2]).toBe(hooks.migrations[2]);
  });

  it("carries fields v2 inspector metadata (section, layout, width) and option icons", () => {
    const parsed = ComponentManifest.parse({ name: "Probe", fields: {
      gap: { type: "number", section: "Layout", layout: "inline", width: "half" },
      align: { type: "radio", options: [{ label: "Left", value: "left", icon: "align-left" }] },
    } });
    const out = compileManifest(parsed, Hero, {}, ctx) as unknown as Record<string, any>;
    expect(out.fields.gap).toEqual({ type: "number", label: "Gap", metadata: { pagekit: { section: "Layout", layout: "inline", width: "half" } } });
    expect(out.fields.align.options[0]).toEqual({ label: "Left", value: "left", icon: "align-left" });
    expect(() => ComponentManifest.parse({ fields: { x: { type: "text", width: "third" } } })).toThrow();
  });

  it("collects top-level defaults", () => {
    expect(c.defaultProps).toEqual({ title: "Hello", align: "center", dark: false, image: null });
  });

  it("compiles built-ins and sugar to Puck primitives", () => {
    expect(c.fields.title).toEqual({ type: "text", label: "Title", contentEditable: true, metadata: { pagekit: { required: true, maxLength: 80 } } });
    expect(c.fields.align.options).toEqual([{ label: "Left", value: "left" }, { label: "Center", value: "center" }, { label: "Right", value: "right" }]);
    expect(c.fields.dark).toEqual({ type: "radio", label: "Dark", options: [{ label: "On", value: true }, { label: "Off", value: false }] });
    expect(c.fields.content).toEqual({ type: "slot", label: "Content", allow: ["Heading"] });
    expect(c.fields.product.fetchList).toBe(hooks.fetchProducts);
  });

  it("compiles arrays with item defaults and a summary template", () => {
    expect(c.fields.links.type).toBe("array");
    expect(c.fields.links.max).toBe(3);
    expect(c.fields.links.defaultItemProps).toEqual({ label: "Learn more" });
    expect(c.fields.links.getItemSummary({ label: "Docs" }, 0)).toBe("Docs");
    expect(c.fields.links.getItemSummary({}, 1)).toBe("Item 2");
  });

  it("expands presets", () => {
    expect(c.fields.style).toMatchObject({ type: "object", label: "Spacing", objectFields: { top: { type: "number" }, bottom: { type: "number" } } });
  });

  it("keeps custom field types native with validated options", () => {
    expect(c.fields.image).toEqual({ type: "image", label: "Image", aspect: "16/9" });
  });

  it("compiles visibleWhen into resolveFields", async () => {
    const fields = await c.resolveFields({ props: { dark: false } }, { fields: c.fields });
    expect(fields.overlay.visible).toBe(false);
    const shown = await c.resolveFields({ props: { dark: true } }, { fields: c.fields });
    expect(shown.overlay.visible).toBe(true);
  });

  it("render calls the component", () => {
    expect(c.render({ title: "x" })).toBeTruthy();
  });

  it("derives the name from the folder and reports bad hook refs / unknown types / bad manifests", () => {
    expect(compileManifest({}, Hero, {}, ctx, { folder: "call-to-action" }).name).toBe("CallToAction");
    expect(() => compileManifest({ name: "X", fields: { p: { type: "external", fetchList: "hooks#missing" } } }, Hero, {}, ctx)).toThrow(/hooks#missing/);
    expect(() => compileManifest({ name: "X", fields: { p: { type: "colour" } } }, Hero, {}, ctx)).toThrow(/unknown field type "colour" in X\.p/);
    expect(() => compileManifest({ name: "lower" }, Hero, {}, ctx)).toThrow(/invalid manifest/);
    expect(() => compileManifest({ name: "X", fields: { s: { $preset: "nope" } } }, Hero, {}, ctx)).toThrow(/unknown preset/);
  });

  it("picks up resolveData/resolveFields exported from hooks.ts by convention", async () => {
    const resolveData = async (d: unknown) => d;
    const resolveFields = async (_d: unknown, p: { fields: Record<string, unknown> }) => ({ ...p.fields, extra: { type: "text" } });
    const k = compileManifest({ name: "K", fields: { a: { type: "text", visibleWhen: { b: 1 } } } }, Hero, { resolveData, resolveFields }, ctx) as any;
    expect(k.resolveData).toBe(resolveData);
    const out = await k.resolveFields({ props: { b: 2 } }, { fields: k.fields });
    expect(out.a.visible).toBe(false);
    expect(out.extra).toEqual({ type: "text" });
  });
});

describe("conditions", () => {
  it("matches equality, one-of and nested paths", () => {
    expect(matchesCondition({ a: 1, b: { c: "x" } }, { a: 1, "b.c": ["x", "y"] })).toBe(true);
    expect(matchesCondition({ a: 2 }, { a: 1 })).toBe(false);
  });
  it("sets visibility on nested object fields", async () => {
    const rf = composeResolveFields({ "box.inner": { on: true } });
    const fields = await rf({ props: { on: false } }, { fields: { box: { type: "object", objectFields: { inner: { type: "text" } } } } });
    expect(fields.box.objectFields.inner.visible).toBe(false);
  });
});
