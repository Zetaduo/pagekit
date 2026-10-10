import { describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import { colorField, ColorInput } from "../src/color";

describe("colorField", () => {
  it("has the color type and renders an input", () => {
    expect(colorField.type).toBe("color");
    const onChange = vi.fn();
    const { getByLabelText } = render(
      <ColorInput field={{ type: "color", label: "Brand" }} name="brand" value="#ff0000" onChange={onChange} ctx={{ portalContainer: null }} />,
    );
    fireEvent.input(getByLabelText("Brand"), { target: { value: "#00ff00" } });
    expect(onChange).toHaveBeenCalledWith("#00ff00");
  });
});
