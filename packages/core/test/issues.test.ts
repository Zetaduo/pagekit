import { describe, expect, it } from "vitest";
import { z } from "zod";
import { flattenIssues, parseManifest, parseStandard } from "../src";

describe("readable union errors", () => {
  it("built-in fields with bad options report the real problem, not 'reserved built-in field type'", () => {
    const r = parseManifest({ name: "Hero", fields: { a: { type: "select" }, c: { type: "number", min: "x" }, d: { type: "radio", options: [{ label: 1, value: "v" }] } } });
    expect(r.success).toBe(false);
    expect(!r.success && r.issues).toEqual([
      { path: "fields.a.options", message: "Invalid input: expected array, received undefined" },
      { path: "fields.c.min", message: "Invalid input: expected number, received string" },
      { path: "fields.d.options.0.label", message: "Invalid input: expected string, received number" },
    ]);
  });
  it("same-depth failures list the alternatives; deeper branches win", () => {
    const S = z.union([z.string().regex(/^#/, "expected #hex"), z.string().regex(/^token:/, "expected token:name")]);
    expect(flattenIssues(S.safeParse("red").error!.issues as never)).toEqual([{ path: "", message: "no variant matched; expected one of: expected #hex | expected token:name" }]);
    const T = z.union([z.number(), z.boolean(), z.null()]);
    expect(flattenIssues(T.safeParse("x").error!.issues as never)[0]!.message).toBe("Invalid input: expected number | boolean | null, received string");
    const U = z.object({ v: z.union([z.string(), z.object({ src: z.string(), alt: z.string() })]) });
    expect(() => parseStandard(U, { v: { src: "a" } })).toThrow("v.alt: Invalid input: expected string, received undefined");
  });
});
