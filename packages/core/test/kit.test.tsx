import { describe, expect, expectTypeOf, it } from "vitest";
import { z } from "zod";
import { defineComponent } from "../src/define";
import { defineField } from "../src/fields";
import { createPagekit } from "../src/kit";

const Heading = defineComponent<{ text: string; level: "h1" | "h2" }>({
  name: "Heading",
  category: "typography",
  icon: "heading",
  fields: { text: { type: "text" }, level: { type: "select", options: [{ label: "H1", value: "h1" }, { label: "H2", value: "h2" }] } },
  defaultProps: { text: "Hi", level: "h2" },
  resolveFields: async (_d, p) => p.fields,
  resolvePermissions: async () => ({}),
  render: ({ text, level: L }) => <L>{text}</L>,
});
const Section = defineComponent<{ content: unknown; body: unknown; items: { body: unknown; title: string }[]; tone: string }>({
  name: "Section",
  version: 3,
  migrations: { 3: (p) => p },
  fields: {
    content: { type: "slot" },
    body: { type: "richtext" },
    items: { type: "array", arrayFields: { body: { type: "richtext" }, title: { type: "text" } } },
    tone: { type: "color" } as never,
  },
  render: () => <section />,
});
const color = defineField<string, { swatches?: string[] }>({
  type: "color",
  render: () => null,
  options: z.object({ swatches: z.array(z.string()).optional() }),
  serverTransform: (v) => String(v).toLowerCase(),
});

describe("createPagekit", () => {
  const kit = createPagekit({ components: [Heading, Section], fields: [color], categories: { typography: { title: "Text", defaultExpanded: true } } });

  it("builds the editor config with pagekit metadata and labels", () => {
    expect(Object.keys(kit.editorConfig.components)).toEqual(["Heading", "Section"]);
    expect(kit.editorConfig.components.Heading!.label).toBe("Heading");
    expect(kit.editorConfig.components.Heading!.metadata).toMatchObject({ pagekit: { icon: "heading", category: "typography", version: 1 } });
    expect(kit.versions).toEqual({ Heading: 1, Section: 3 });
    expect(Object.keys(kit.migrations.Section!)).toEqual(["3"]);
    expect(kit.meta("Heading")).toMatchObject({ label: "Heading", icon: "heading", keywords: [] });
  });

  it("assigns categories, keeping Puck's special `other` last", () => {
    expect(kit.categories).toEqual({
      typography: { title: "Text", components: ["Heading"], defaultExpanded: true },
      other: { title: "Other", components: ["Section"] },
    });
  });

  it("renderConfig drops editor-only code but keeps slot/richtext field definitions", () => {
    const h = kit.renderConfig.components.Heading as Record<string, unknown>;
    expect(h.resolveFields).toBeUndefined();
    expect(h.resolvePermissions).toBeUndefined();
    expect(h.fields).toBeUndefined();
    expect(typeof h.render).toBe("function");
    expect(h.defaultProps).toEqual({ text: "Hi", level: "h2" });
    expect((kit.renderConfig.components.Section as Record<string, unknown>).fields).toEqual({
      content: { type: "slot" },
      body: { type: "richtext" },
      items: { type: "array", arrayFields: { body: { type: "richtext" } } },
    });
    expect(kit.renderConfig.categories).toBeUndefined();
  });

  it("validates custom field types used in code-first components and collects serverTransforms", () => {
    expect(kit.editorConfig.components.Section!.fields!.tone).toEqual({ type: "color" });
    expect(kit.serverTransforms.Section!.tone!("#ABC")).toBe("#abc");
    expect(() => createPagekit({ components: [Section] })).toThrow(/unknown field type "color" in Section\.tone/);
  });

  it("fallback field mode compiles custom types to type: custom", () => {
    const k = createPagekit({ components: [Section], fields: [color], fieldMode: "fallback" });
    expect(k.editorConfig.components.Section!.fields!.tone!.type).toBe("custom");
    expect(k.fields.mode).toBe("fallback");
  });

  it("applies presets in order (later wins), exclude and override", () => {
    const Heading2 = defineComponent({ ...Heading, label: "Preset heading" });
    const k = createPagekit({ presets: [{ components: [Heading2, Section] , fields: [color] }], registry: { components: [Heading] }, exclude: ["Section"], override: { Heading: { label: "Title" } } });
    expect(Object.keys(k.editorConfig.components)).toEqual(["Heading"]);
    expect(k.editorConfig.components.Heading!.label).toBe("Title");
    expect(() => createPagekit({ components: [Heading, Heading] })).toThrow(/duplicate component/);
    expect(() => createPagekit({ override: { Nope: {} } })).toThrow(/unknown component/);
  });

  it("compiles pageMeta with the manifest field syntax", () => {
    const k = createPagekit({ pageMeta: { title: { type: "text", required: true, default: "Untitled" }, seo: { type: "object", fields: { description: { type: "textarea" } } } } });
    expect(k.pageMeta.defaults).toEqual({ title: "Untitled" });
    expect(k.pageMeta.fields.seo.objectFields.description.type).toBe("textarea");
    expect(() => createPagekit({ pageMeta: { bad: { type: "select", options: [] } } })).toThrow(/pageMeta\.bad/);
  });

  it("passes theme tokens through", () => {
    expect(createPagekit({ theme: { tokens: { "--pagekit-color-primary": "red" } } }).theme.tokens).toEqual({ "--pagekit-color-primary": "red" });
  });
});

describe("types", () => {
  it("defineComponent infers render props from the generic", () => {
    defineComponent<{ title: string; count: number }>({
      name: "T",
      render: (props) => {
        expectTypeOf(props.title).toEqualTypeOf<string>();
        expectTypeOf(props.count).toEqualTypeOf<number>();
        return <div />;
      },
    });
  });
});
