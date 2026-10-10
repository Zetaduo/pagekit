import { describe, expect, it } from "vitest";
import { createPagekit, defineComponent, defineField } from "../src";
import { GlobRegistryError, registryFromContext, registryFromGlob } from "../src/glob";

const Hero = (p: { title: string }) => <h1>{p.title}</h1>;
const color = defineField<string>({ type: "color", render: () => null });

describe("registryFromGlob", () => {
  it("pairs index/manifest/hooks by folder, keeps code-first components, discovers fields, skips _private and stories", () => {
    const reg = registryFromGlob({
      components: {
        "./blocks/hero/index.tsx": { default: Hero },
        "./blocks/note/index.tsx": { default: defineComponent({ name: "Note", render: () => <p /> }) },
        "./blocks/_draft/index.tsx": { default: Hero },
      },
      manifests: { "./blocks/hero/component.json": { default: { fields: { title: { type: "text", default: "Hi" }, tint: { type: "color" } }, hooks: { resolveData: "hooks#resolveData" } } } },
      hooks: { "./blocks/hero/hooks.ts": { resolveData: async (d: unknown) => d } },
      fields: { "./fields/color/index.tsx": { default: color }, "./fields/color/color.stories.tsx": {} },
    });
    expect(reg.components.map((c) => c.name)).toEqual(["Note"]);
    expect(reg.manifests.map((m) => m.folder)).toEqual(["hero"]);
    const kit = createPagekit({ registry: reg });
    expect(Object.keys(kit.editorConfig.components).sort()).toEqual(["Hero", "Note"]);
    expect(kit.editorConfig.components.Hero!.defaultProps).toEqual({ title: "Hi" });
    expect(typeof kit.editorConfig.components.Hero!.resolveData).toBe("function");
    expect(kit.fields.has("color")).toBe(true);
  });

  it("parses raw YAML strings with a host-supplied parser and reports every problem with its path", () => {
    const ok = registryFromGlob({ components: { "./b/x/index.tsx": { default: Hero } }, manifests: { "./b/x/component.yaml": "name: X" }, parse: () => ({ name: "X" }) });
    expect(ok.manifests[0]!.manifest).toMatchObject({ name: "X" });
    try {
      registryFromGlob({
        components: { "./b/a/index.tsx": { default: Hero }, "./b/c/index.tsx": { default: 42 } },
        manifests: { "./b/a/component.json": { default: { fields: { t: { type: 7 } } } }, "./b/orphan/component.json": {}, "./b/c/component.json": {} },
      });
      expect.fail("should throw");
    } catch (e) {
      expect(e).toBeInstanceOf(GlobRegistryError);
      const msg = (e as Error).message;
      expect(msg).toContain("./b/a/component.json: fields.t");
      expect(msg).toContain("./b/orphan/component.json: manifest without an index.tsx");
      expect(msg).toContain("./b/c/index.tsx: default export must be the React component");
    }
  });

  it("render-only registries can ignore unregistered field types", () => {
    const reg = registryFromGlob({ components: { "./b/h/index.tsx": { default: Hero } }, manifests: { "./b/h/component.json": { name: "H", fields: { tint: { type: "color" } } } } });
    expect(() => createPagekit({ registry: reg })).toThrow(/color/);
    const kit = createPagekit({ registry: reg, unknownFieldTypes: "ignore" });
    expect(kit.renderConfig.components.H).toBeTruthy();
  });

  it("registryFromContext adapts require.context", () => {
    const mods: Record<string, unknown> = { "./hero/index.tsx": { default: Hero }, "./hero/component.json": { name: "Hero" } };
    const ctx = (keys: string[]) => Object.assign((id: string) => mods[id], { keys: () => keys });
    const reg = registryFromContext({ components: ctx(["./hero/index.tsx"]), manifests: ctx(["./hero/component.json"]) });
    expect(reg.manifests[0]!.manifest).toMatchObject({ name: "Hero" });
  });
});
