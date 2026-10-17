import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { colorCss, formatDate, gradientCss, linkProps, parseStandard, responsiveVars, shadowCss, typographyStyle, valueAt } from "@pagekitjs/core";
import {
  CodeInput, codeField, ColorInput, colorField, DateInput, dateField, GradientInput, gradientField, IconInput, ImageInput, imageField, LinkInput, linkField, localToIso,
  ResponsiveInput, responsiveField, SelectField, ShadowInput, shadowField, SpacingInput, spacingField, SubFieldProvider, TypographyInput, typographyField, type SubFieldRenderer,
} from "../src";

const ctx = { portalContainer: null };

/** Stateful harness: renders a field and keeps its value, exposing the latest one. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function harness<V>(C: (p: any) => React.ReactNode, field: Record<string, unknown>, initial: V) {
  const seen: { value: V } = { value: initial };
  function H() {
    const [v, setV] = useState<V>(initial);
    seen.value = v;
    return <C {...{ field, name: "f", value: v, onChange: (x: V) => setV(x), ctx }} />;
  }
  render(<H />);
  return seen;
}

describe("color (tokens, alpha)", () => {
  it("picks a site token, shows it as a chip, detaches back to hex; alpha slider writes 8-digit hex", () => {
    const seen = harness(ColorInput as never, { type: "color", label: "Tint", alpha: true }, "");
    fireEvent.click(screen.getByLabelText("Tint: choose colour"));
    fireEvent.click(screen.getByRole("button", { name: "Token Primary" }));
    expect(seen.value).toBe("token:primary");
    expect(screen.getByText("Primary")).toBeTruthy();
    expect(colorCss(seen.value)).toBe("var(--pagekit-color-primary)");
    fireEvent.click(screen.getByLabelText("Tint: detach token"));
    const input = screen.getByLabelText("Tint");
    fireEvent.change(input, { target: { value: "3b82f6" } });
    fireEvent.blur(input);
    expect(seen.value).toBe("#3b82f6");
    fireEvent.click(screen.getByLabelText("Tint: choose colour"));
    fireEvent.change(screen.getByLabelText("Tint: alpha"), { target: { value: "50" } });
    expect(seen.value).toBe("#3b82f680");
    expect(screen.getAllByText("50%").length).toBeGreaterThan(0);
    expect(() => parseStandard(colorField.value!, "token:Bad!")).toThrow();
    expect(parseStandard(colorField.value!, "token:muted-fg")).toBe("token:muted-fg");
  });
});

describe("spacing (unlink, auto)", () => {
  it("link toggle equalises; unlinked edits one side; margins offer auto", () => {
    const seen = harness(SpacingInput as never, { type: "spacing", label: "Box" }, { margin: { top: "2", right: "4", bottom: "2", left: "4" } } as never);
    const sw = screen.getByRole("button", { name: "Link margin and padding sides" });
    expect(sw.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(sw);
    expect((seen.value as { margin: object }).margin).toEqual({ top: "2", right: "2", bottom: "2", left: "2" });
    fireEvent.click(sw);
    fireEvent.change(screen.getByLabelText("margin left"), { target: { value: "auto" } });
    expect((seen.value as { margin: object }).margin).toEqual({ top: "2", right: "2", bottom: "2", left: "auto" });
    expect(within(screen.getByLabelText("padding top")).queryByText("auto")).toBeNull();
    expect(parseStandard(spacingField.value!, seen.value)).toBeTruthy();
  });
});

describe("typography", () => {
  it("preset + overrides, toggles, clears to null; typographyStyle resolves tokens", () => {
    const seen = harness<unknown>(TypographyInput as never, { type: "typography", label: "Type" }, null);
    fireEvent.change(screen.getByLabelText("Type: preset"), { target: { value: "h2" } });
    expect(seen.value).toEqual({ preset: "h2" });
    expect(screen.getByLabelText("Type: weight").querySelector("option[value='']")!.textContent).toBe("Weight (700)");
    fireEvent.change(screen.getByLabelText("Type: weight"), { target: { value: "500" } });
    fireEvent.click(screen.getByRole("switch", { name: "Type: uppercase" }));
    expect(seen.value).toEqual({ preset: "h2", weight: 500, uppercase: true });
    expect(typographyStyle(seen.value as never)).toMatchObject({ fontFamily: "var(--pagekit-font-heading)", fontSize: "2.25rem", fontWeight: 500, textTransform: "uppercase" });
    fireEvent.change(screen.getByLabelText("Type: preset"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Type: weight"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("switch", { name: "Type: uppercase" }));
    expect(seen.value).toBeNull();
    expect(() => parseStandard(typographyField.value!, { weight: 450 })).toThrow();
  });
});

describe("responsive", () => {
  const direct: SubFieldRenderer = ({ field, name, id, value, onChange, readOnly }) =>
    field.type === "select" ? <SelectField field={field as never} name={name} id={id} value={value} onChange={onChange} readOnly={readOnly} /> : null;
  it("wraps any field per breakpoint: base, overrides, inheritance, clear", () => {
    const seen: { value: unknown } = { value: null };
    function H() {
      const [v, setV] = useState<unknown>({ base: "1" });
      seen.value = v;
      return (
        <SubFieldProvider value={direct}>
          <ResponsiveInput field={{ type: "responsive", label: "Columns", field: { type: "select", options: [{ label: "1", value: "1" }, { label: "2", value: "2" }, { label: "3", value: "3" }] } } as never} name="cols" value={v as never} onChange={setV} ctx={ctx} />
        </SubFieldProvider>
      );
    }
    render(<H />);
    const bps = screen.getByRole("radiogroup", { name: "Columns: breakpoint" });
    fireEvent.click(within(bps).getByRole("radio", { name: "≥ 768px" }));
    expect(screen.getByText("Inherits from Base")).toBeTruthy();
    fireEvent.click(screen.getByRole("combobox"));
    fireEvent.click(screen.getByRole("option", { name: "3" }));
    expect(seen.value).toEqual({ base: "1", md: "3" });
    expect(screen.getByText("Overrides from 768px")).toBeTruthy();
    fireEvent.click(within(bps).getByRole("radio", { name: "≥ 1024px" }));
    expect(screen.getByText("Inherits from MD")).toBeTruthy();
    fireEvent.click(within(bps).getByRole("radio", { name: "≥ 768px" }));
    fireEvent.click(screen.getByRole("button", { name: "Clear override" }));
    expect(seen.value).toEqual({ base: "1" });
    expect(valueAt({ base: 1, md: 3 }, 800)).toBe(3);
    expect(valueAt({ base: 1, md: 3 }, 500)).toBe(1);
    expect(responsiveVars("cols", { base: 1, lg: 4 })).toEqual({ "--cols": "1", "--cols-lg": "4" });
    expect(() => parseStandard(responsiveField.value!, { md: 1 })).toThrow();
  });
});

describe("code (lazy)", () => {
  it("loads the editor, counts lines, indents with Tab and keeps indentation on Enter", async () => {
    const seen = harness(CodeInput as never, { type: "code", label: "Snippet", language: "css" }, ".a {\n  color: red;\n}");
    const ta = (await screen.findByLabelText("Snippet")) as HTMLTextAreaElement;
    expect(screen.getByText("3 lines")).toBeTruthy();
    expect(screen.getByText("css")).toBeTruthy();
    ta.setSelectionRange(0, 0);
    fireEvent.keyDown(ta, { key: "Tab" });
    expect(seen.value).toBe("  .a {\n  color: red;\n}");
    const end = "  .a {\n  color: red;".length;
    ta.setSelectionRange(end, end);
    fireEvent.keyDown(ta, { key: "Enter" });
    expect(seen.value).toBe("  .a {\n  color: red;\n  \n}");
    expect(parseStandard(codeField.value!, "x")).toBe("x");
  });
});

describe("date", () => {
  it("date and datetime values, Today button, locale preview", () => {
    const seen = harness(DateInput as never, { type: "date", label: "Published", locale: "en-US" }, "");
    fireEvent.change(screen.getByLabelText("Published"), { target: { value: "2026-03-04" } });
    expect(seen.value).toBe("2026-03-04");
    expect(screen.getByText("Mar 4, 2026")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Today" }));
    expect(seen.value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(localToIso("2026-03-04T09:30")).toMatch(/^2026-03-04T09:30:00[+-]\d{2}:\d{2}$/);
    expect(formatDate("2026-03-04T09:30:00Z", "en-US", true)).toMatch(/Mar 4, 2026/);
    expect(() => parseStandard(dateField.value!, "04/03/2026")).toThrow();
    expect(parseStandard(dateField.value!, "2026-03-04T09:30:00+01:00")).toBeTruthy();
  });
});

describe("gradient", () => {
  it("adds a default gradient, edits angle/type/stops, removes", () => {
    const seen = harness<unknown>(GradientInput as never, { type: "gradient", label: "Bg" }, null);
    fireEvent.click(screen.getByRole("button", { name: "Add gradient" }));
    expect(gradientCss(seen.value as never)).toBe("linear-gradient(135deg, var(--pagekit-color-primary) 0%, var(--pagekit-color-accent) 100%)");
    // fireEvent.change(screen.getByLabelText("Bg: angle"), { target: { value: "90" } });
    const angle = within(screen.getByLabelText("Bg: angle")).getByRole("combobox");
    fireEvent.click(angle);
    fireEvent.click(screen.getByRole("option", { name: "90°" }));
    expect((seen.value as { angle: number }).angle).toBe(90);
    fireEvent.click(screen.getByRole("button", { name: "Add stop" }));
    expect((seen.value as { stops: unknown[] }).stops).toHaveLength(3);
    fireEvent.change(screen.getByLabelText("Stop 2 position"), { target: { value: "30" } });
    expect((seen.value as { angle: number; stops: Array<{ at: number }> }).stops[1]!.at).toBe(30);
    fireEvent.click(screen.getByRole("radio", { name: "Radial" }));
    expect(gradientCss(seen.value as never)).toMatch(/^radial-gradient\(circle, /);
    expect(parseStandard(gradientField.value!, seen.value)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Remove stop" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove gradient" }));
    expect(seen.value).toBeNull();
  });
});

describe("shadow", () => {
  it("tokens and a custom layer", () => {
    const seen = harness<unknown>(ShadowInput as never, { type: "shadow", label: "Elevation" }, null);
    fireEvent.click(screen.getByRole("radio", { name: "MD" }));
    expect(seen.value).toBe("md");
    expect(shadowCss("md")).toBe("var(--pagekit-shadow-md)");
    fireEvent.click(screen.getByRole("button", { name: "Elevation: add shadow layer" }));
    fireEvent.change(screen.getByLabelText("Elevation: Blur"), { target: { value: "20" } });
    fireEvent.click(screen.getByRole("switch", { name: "Elevation: inset" }));
    expect(shadowCss(seen.value as never)).toBe("inset 0px 4px 20px 0px #0000001f");
    expect(parseStandard(shadowField.value!, seen.value)).toBeTruthy();
    // "+" adds a second layer; "−" removes it; removing the last falls back to "none".
    fireEvent.click(screen.getByRole("button", { name: "Elevation: add shadow layer" }));
    expect((seen.value as { layers: unknown[] }).layers).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Elevation: remove layer 2" }));
    fireEvent.click(screen.getByRole("button", { name: "Elevation: remove layer 1" }));
    expect(seen.value).toBe("none");
    expect(() => parseStandard(shadowField.value!, "xxl")).toThrow();
  });
});

describe("image focal point", () => {
  it("arrow keys move the focal point; Center clears it", () => {
    const seen = harness<unknown>(ImageInput as never, { type: "image", label: "Hero" }, { src: "/a.png" });
    const handle = screen.getByRole("slider", { name: "Hero: focal point" });
    fireEvent.keyDown(handle, { key: "ArrowRight", shiftKey: true });
    fireEvent.keyDown(handle, { key: "ArrowUp" });
    expect((seen.value as { focal: object }).focal).toEqual({ x: 0.6, y: 0.49 });
    expect(screen.getByText("Focal 60% × 49%")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Center" }));
    expect(seen.value).toEqual({ src: "/a.png" });
    expect(() => parseStandard(imageField.value!, { src: "/a", focal: { x: 2, y: 0 } })).toThrow();
  });
});

describe("link advanced", () => {
  it("anchor, title, rel toggles; linkProps adds noopener for new tabs", () => {
    const seen = harness(LinkInput as never, { type: "link", label: "CTA" }, { href: "/pricing" });
    fireEvent.click(screen.getByRole("button", { name: "Advanced" }));
    fireEvent.change(screen.getByLabelText("CTA: anchor"), { target: { value: "#plans" } });
    fireEvent.click(screen.getByRole("switch", { name: "rel nofollow" }));
    fireEvent.click(screen.getByRole("switch", { name: "Open in new tab" }));
    expect(seen.value).toEqual({ href: "/pricing", anchor: "plans", rel: "nofollow", target: "_blank" });
    expect(linkProps(seen.value as never)).toEqual({ href: "/pricing#plans", target: "_blank", rel: "nofollow noopener noreferrer" });
    expect(linkProps({ href: "javascript:alert(1)" })).toEqual({ href: "#" });
    expect(parseStandard(linkField.value!, seen.value)).toBeTruthy();
  });
});

describe("icon keyboard", () => {
  it("ArrowDown from search enters the grid; arrows move; Enter in search picks the first result", async () => {
    const onChange = vi.fn();
    render(<IconInput field={{ type: "icon", label: "Glyph" }} name="icon" value="" onChange={onChange} ctx={ctx} />);
    fireEvent.click(screen.getByLabelText("Glyph: choose icon"));
    const search = screen.getByLabelText("Search icons");
    await act(async () => { fireEvent.change(search, { target: { value: "arrow" } }); });
    fireEvent.keyDown(search, { key: "ArrowDown" });
    const opts = screen.getAllByRole("option");
    expect(document.activeElement).toBe(opts[0]);
    fireEvent.keyDown(opts[0]!, { key: "ArrowRight" });
    expect(document.activeElement).toBe(opts[1]);
    fireEvent.keyDown(opts[1]!, { key: "ArrowDown" });
    expect(document.activeElement).toBe(opts[9]);
    fireEvent.keyDown(search, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith(opts[0]!.getAttribute("aria-label"));
  });
});

describe("reset to default (FieldShell)", () => {
  it("shows the reset button only when dirty, and calls reset", async () => {
    const { FieldShell, FieldResetProvider } = await import("../src");
    const reset = vi.fn();
    const { rerender } = render(<FieldResetProvider value={{ dirty: false, reset }}><FieldShell name="title"><input /></FieldShell></FieldResetProvider>);
    expect(screen.queryByRole("button", { name: "Reset Title to default" })).toBeNull();
    rerender(<FieldResetProvider value={{ dirty: true, reset }}><FieldShell name="title"><input /></FieldShell></FieldResetProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Reset Title to default" }));
    expect(reset).toHaveBeenCalled();
    rerender(<FieldResetProvider value={{ dirty: true, reset }}><FieldShell name="title" readOnly><input /></FieldShell></FieldResetProvider>);
    expect(screen.queryByRole("button", { name: "Reset Title to default" })).toBeNull();
  });
});
