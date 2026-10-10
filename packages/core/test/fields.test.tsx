import { describe, expect, it } from "vitest";
import { z } from "zod";
import { createFieldRegistry, defineField } from "../src/fields";
import { SchemaValidationError } from "../src/standard";

const f = (type: string) => defineField<string>({ type, render: () => null });

describe("createFieldRegistry", () => {
  it("rejects built-in shadows, bad ids and duplicates", () => {
    expect(() => createFieldRegistry([f("text")])).toThrow(/built-in/);
    expect(() => createFieldRegistry([f("toggle")])).toThrow(/built-in/);
    expect(() => createFieldRegistry([f("Color")])).toThrow(/invalid/);
    expect(() => createFieldRegistry([f("color"), f("color")])).toThrow(/duplicate/);
  });

  it("validates options with a Standard Schema (zod) and applies its defaults", () => {
    const slider = defineField<number, { max: number; step: number }>({
      type: "slider",
      render: () => null,
      options: z.object({ max: z.number(), step: z.number().default(1) }),
    });
    const reg = createFieldRegistry([slider]);
    expect(reg.compile({ type: "slider", label: "S", max: 3 })).toEqual({ type: "slider", label: "S", max: 3, step: 1 });
    expect(() => reg.compile({ type: "slider" }, "Hero.size")).toThrow(SchemaValidationError);
    expect(() => reg.compile({ type: "slider" }, "Hero.size")).toThrow(/Hero\.size/);
    expect(() => reg.compile({ type: "nope" })).toThrow(/unknown field type/);
  });

  it("keeps base keys (label, metadata, visible) out of option validation", () => {
    const strict = defineField<string, { a?: string }>({ type: "strict", render: () => null, options: z.strictObject({ a: z.string().optional() }) });
    const reg = createFieldRegistry([strict]);
    expect(reg.compile({ type: "strict", label: "L", metadata: { x: 1 }, visible: false, a: "y" })).toEqual({ type: "strict", label: "L", metadata: { x: 1 }, visible: false, a: "y" });
  });

  it("fallback mode produces type: custom with a render function", () => {
    const reg = createFieldRegistry([f("color")], { mode: "fallback" });
    const out = reg.compile({ type: "color", label: "C" });
    expect(out.type).toBe("custom");
    expect(typeof out.render).toBe("function");
    expect(reg.all()).toHaveLength(1);
  });
});
