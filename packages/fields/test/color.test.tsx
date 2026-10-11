import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { colorField, ColorInput, normalizeHex } from "../src/color";
import { parseStandard } from "@pagekitjs/core";

describe("colorField", () => {
  it("commits valid hex on blur/Enter and flags invalid input", () => {
    const onChange = vi.fn();
    render(<ColorInput field={{ type: "color", label: "Brand" }} name="brand" value="#ff0000" onChange={onChange} ctx={{ portalContainer: null }} />);
    const input = screen.getByLabelText("Brand") as HTMLInputElement;
    expect(input.value).toBe("ff0000");
    fireEvent.change(input, { target: { value: "00FF00" } });
    fireEvent.blur(input);
    expect(onChange).toHaveBeenLastCalledWith("#00ff00");
    fireEvent.change(input, { target: { value: "zz" } });
    expect(input.getAttribute("aria-invalid")).toBe("true");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("opens a picker popover inside the scoped portal container (never document.body) and picks swatches", () => {
    const container = document.createElement("div");
    container.className = "pagekit__root pagekit__portal-root";
    document.body.appendChild(container);
    const onChange = vi.fn();
    render(<ColorInput field={{ type: "color", label: "Brand", swatches: ["#123456"] }} name="brand" value="" onChange={onChange} ctx={{ portalContainer: container }} />);
    fireEvent.click(screen.getByLabelText("Brand: choose colour"));
    const dialog = screen.getByRole("dialog", { name: "Brand picker" });
    expect(container.contains(dialog)).toBe(true);
    expect(dialog.parentElement).toBe(container);
    fireEvent.click(screen.getByLabelText("#123456"));
    expect(onChange).toHaveBeenCalledWith("#123456");
    expect(screen.queryByRole("dialog")).toBeNull();
    container.remove();
  });

  it("closes on Escape and outside pointerdown", () => {
    render(<ColorInput field={{ type: "color", label: "C" }} name="c" value="" onChange={() => {}} ctx={{ portalContainer: null }} />);
    fireEvent.click(screen.getByLabelText("C: choose colour"));
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByLabelText("C: choose colour"));
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("validates values and options", () => {
    expect(normalizeHex("ABC")).toBe("#abc");
    expect(normalizeHex("#12345")).toBeNull();
    expect(() => parseStandard(colorField.value!, "red")).toThrow();
    expect(parseStandard(colorField.options!, { swatches: ["#fff"] })).toEqual({ swatches: ["#fff"] });
  });
});
