import { describe, expect, it } from "vitest";
import { colorField } from "../src/color";

describe("colorField", () => {
  it("has the color type", () => {
    expect(colorField.type).toBe("color");
  });
});
