import { describe, expect, it } from "vitest";
import { createFieldRegistry, defineField } from "../src/fields";

const f = (type: string) => defineField<string>({ type, render: () => null });

describe("createFieldRegistry", () => {
  it("rejects built-in shadows, bad ids and duplicates", () => {
    expect(() => createFieldRegistry([f("text")])).toThrow(/built-in/);
    expect(() => createFieldRegistry([f("Color")])).toThrow(/invalid/);
    expect(() => createFieldRegistry([f("color"), f("color")])).toThrow(/duplicate/);
  });
  it("compiles native fields as-is and validates options", () => {
    const def = defineField<string, { max: number }>({
      type: "slider",
      render: () => null,
      options: { parse: (i) => { const o = i as { max?: unknown }; if (typeof o.max !== "number") throw new Error("max required"); return { max: o.max }; } },
    });
    const reg = createFieldRegistry([def]);
    expect(reg.compile("slider", { type: "slider", label: "S", max: 3 })).toEqual({ type: "slider", label: "S", max: 3 });
    expect(() => reg.compile("slider", { type: "slider" })).toThrow(/max required/);
    expect(() => reg.compile("nope", {})).toThrow(/unknown/);
  });
});
