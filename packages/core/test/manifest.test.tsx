import { describe, expect, it } from "vitest";
import { parseManifest, componentJsonSchema } from "../src/manifest";
import { defineComponent } from "../src/define";
import { createPagekit } from "../src/kit";

describe("manifest schema", () => {
  it("accepts a minimal manifest and applies defaults", () => {
    const r = parseManifest({ name: "Hero", fields: { title: { type: "text", default: "Hi" } } });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.version).toBe(1);
  });

  it("expands option shorthand", () => {
    const r = parseManifest({ fields: { align: { type: "radio", options: ["left", "center"] } } });
    expect(r.success).toBe(true);
    if (r.success) expect((r.data.fields.align as { options: unknown[] }).options[0]).toEqual({ label: "Left", value: "left" });
  });

  it("rejects unknown top-level keys and bad names", () => {
    expect(parseManifest({ name: "hero" }).success).toBe(false);
    expect(parseManifest({ nope: true }).success).toBe(false);
  });

  it("emits a JSON schema", () => {
    expect(componentJsonSchema).toHaveProperty("type", "object");
  });
});

describe("createPagekit", () => {
  it("builds a Puck config from an explicit registry", () => {
    const Heading = defineComponent<{ text: string }>({
      name: "Heading",
      fields: { text: { type: "text" } },
      defaultProps: { text: "Hello" },
      render: ({ text }) => <h2>{text}</h2>,
    });
    const kit = createPagekit({ components: [Heading] });
    expect(Object.keys(kit.editorConfig.components)).toEqual(["Heading"]);
    expect(kit.versions).toEqual({ Heading: 1 });
  });
});
