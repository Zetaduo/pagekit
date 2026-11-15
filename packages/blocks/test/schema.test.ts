import { createPagekit } from "@pagekitjs/core";
import { describe, expect, it } from "vitest";
import { basicBlockRenders, basicBlockSchemas, basicBlocks } from "../src";

describe("basic block schemas", () => {
  it("exposes every reference block as a schema and a render", () => {
    const names = (basicBlocks.components ?? []).map((c) => c.name).sort();
    expect(basicBlockSchemas.map((s) => s.name).sort()).toEqual(names);
    expect(Object.keys(basicBlockRenders).sort()).toEqual(names);
    for (const schema of basicBlockSchemas) {
      expect(schema).not.toHaveProperty("render");
      const block = (basicBlocks.components ?? []).find((c) => c.name === schema.name);
      expect(block?.fields).toBe(schema.fields);
      expect(block?.defaultProps).toBe(schema.defaultProps);
      expect(typeof basicBlockRenders[schema.name]).toBe("function");
    }
  });

  it("rebuilds the reference kit from schemas plus renders", () => {
    const kit = createPagekit({ schema: { components: basicBlockSchemas }, components: basicBlockRenders, unknownFieldTypes: "ignore" });
    expect(Object.keys(kit.editorConfig.components).sort()).toEqual((basicBlocks.components ?? []).map((c) => c.name).sort());
    expect(kit.renderConfig.components.Hero!.render).toBe(basicBlockRenders.Hero);
  });
});
