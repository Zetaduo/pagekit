import { actionFieldSchema, createPagekit, type ActionDefinition } from "@pagekitjs/core";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ActionInput, actionField, defaultFieldSchemas } from "../src";

const actions: ActionDefinition[] = [
  { type: "navigate", id: "navigate", label: "Navigate" },
  { type: "checkout", id: "checkout", label: "Checkout" },
];

describe("action field", () => {
  it("is a schema plus an editor input, and the schema export has no render", () => {
    expect(actionField.type).toBe("action");
    expect(actionField.render).toBe(ActionInput);
    expect(defaultFieldSchemas.find((s) => s.type === "action")).toMatchObject({ type: "action" });
    expect(defaultFieldSchemas.find((s) => s.type === "action")).not.toHaveProperty("render");
    expect(actionFieldSchema.value).toBe(actionField.value);
  });

  it("lists adapter actions and stores a serializable value", async () => {
    const seen: unknown[] = [];
    render(
      <ActionInput
        field={{ type: "action", label: "On click" }}
        name="onClick"
        value={null}
        onChange={(v) => seen.push(v)}
        ctx={{ portalContainer: null, adapters: { link: { resolve: () => ({ href: "" }) }, theme: { tokens: () => ({}) }, data: { load: async () => undefined }, action: { list: () => actions, run: async () => {} } } }}
      />,
    );
    expect(await screen.findByRole("option", { name: "Checkout" })).toBeTruthy();
    fireEvent.change(screen.getByRole("combobox", { name: "On click" }), { target: { value: "navigate" } });
    expect(seen.at(-1)).toEqual({ type: "navigate", id: "navigate" });
  });

  it("registers on an editor kit beside the other default fields", () => {
    const kit = createPagekit({ fields: [actionField] });
    expect(kit.fields.get("action")?.value).toBeTruthy();
  });
});