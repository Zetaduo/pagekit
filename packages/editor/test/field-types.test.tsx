import { describe, expect, it } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Puck, type Config, type Data } from "@puckeditor/core";
import { createFieldRegistry, defineField, type FieldRenderProps } from "@pagekitjs/core";
import { createFieldTypesPlugin } from "../src/field-types";

function Swatch({ name, value, onChange, field, ctx }: FieldRenderProps<string, { tone?: string }>) {
  return (
    <input
      aria-label={`swatch:${name}`}
      data-tone={field.tone ?? ""}
      data-has-ctx={String("portalContainer" in ctx)}
      value={value ?? ""}
      onChange={(e) => onChange(e.currentTarget.value)}
    />
  );
}
const swatch = defineField<string, { tone?: string }>({ type: "swatch", render: Swatch });

// Root fields render without a selection, so the editor shows them immediately.
const config = {
  components: {},
  root: {
    fields: {
      brand: { type: "swatch", label: "Brand", tone: "warm" },
      box: { type: "object", objectFields: { inner: { type: "swatch" } } },
      list: { type: "array", arrayFields: { item: { type: "swatch" } }, getItemSummary: () => "Item" },
    },
    render: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  },
} as unknown as Config;

const data = { root: { props: { brand: "#f00", box: { inner: "#0f0" }, list: [{ item: "#00f" }] } }, content: [] } as unknown as Data;

describe("native custom field types via overrides.fieldTypes", () => {
  it("renders top-level, object-nested and array-nested custom fields and propagates changes", async () => {
    const registry = createFieldRegistry([swatch]);
    let latest: Data | undefined;
    render(<Puck config={config} data={data} plugins={[createFieldTypesPlugin(registry)]} iframe={{ enabled: false }} onChange={(d) => { latest = d; }} />);

    // Puck mounts desktop + mobile layouts, so every field appears twice; use the first.
    const top = (await screen.findAllByLabelText("swatch:brand"))[0]!;
    expect(top).toHaveProperty("value", "#f00");
    expect(top.getAttribute("data-tone")).toBe("warm"); // custom option keys reach the renderer
    expect(top.getAttribute("data-has-ctx")).toBe("true");
    expect(screen.getAllByText("Brand").length).toBeGreaterThan(0); // label re-added by the plugin

    expect((await screen.findAllByLabelText("swatch:box.inner"))[0]).toHaveProperty("value", "#0f0");

    // Array items are collapsed until opened.
    await act(async () => { fireEvent.click((await screen.findAllByText("Item"))[0]!); });
    expect((await screen.findAllByLabelText(/^swatch:list\[0\]\.item$/))[0]).toHaveProperty("value", "#00f");

    await act(async () => { fireEvent.change(top, { target: { value: "#abc" } }); });
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect((latest?.root.props as Record<string, unknown> | undefined)?.brand).toBe("#abc");
  });

  it("fallback mode compiles to type: custom", () => {
    const registry = createFieldRegistry([swatch], { mode: "fallback" });
    const f = registry.compile({ type: "swatch", tone: "cool" });
    expect(f.type).toBe("custom");
    expect(f.tone).toBe("cool");
    expect(typeof f.render).toBe("function");
    expect(createFieldTypesPlugin(registry, { builtins: false }).overrides?.fieldTypes).toEqual({});
    // Default: every Puck built-in + the custom frame are replaced.
    expect(Object.keys(createFieldTypesPlugin(registry).overrides?.fieldTypes ?? {}).sort()).toEqual(
      ["array", "custom", "external", "number", "object", "radio", "richtext", "select", "text", "textarea"],
    );
  });
});
