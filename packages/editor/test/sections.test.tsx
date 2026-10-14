import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { inferSection, SectionScope, sectionOf, withSections } from "../src/sections";

describe("inspector sections (#25)", () => {
  it("infers sensible sections from prop names and types", () => {
    expect(inferSection("paddingY", { type: "select" })).toBe("Spacing");
    expect(inferSection("box", { type: "spacing" })).toBe("Spacing");
    expect(inferSection("background", { type: "select" })).toBe("Background");
    expect(inferSection("accent", { type: "color" })).toBe("Background");
    expect(inferSection("radius", { type: "select" })).toBe("Border");
    expect(inferSection("shadow", { type: "select" })).toBe("Effects");
    expect(inferSection("maxWidth", { type: "select" })).toBe("Size");
    expect(inferSection("direction", { type: "radio" })).toBe("Layout");
    expect(inferSection("fontPair", { type: "select" })).toBe("Typography");
    expect(inferSection("title", { type: "text" })).toBe("Content");
  });

  it("reorders fields by section, honours explicit sections and marks section starts; slots pass through", () => {
    const config = withSections({
      components: {
        Card: {
          fields: {
            background: { type: "select", options: [] },
            title: { type: "text" },
            items: { type: "slot" },
            padding: { type: "select", options: [] },
            tag: { type: "text", metadata: { pagekit: { section: "Advanced" } } },
            body: { type: "textarea" },
          },
          render: () => null,
        },
      },
      root: { fields: { title: { type: "text" } } },
    } as never);
    const fields = (config.components as Record<string, { fields: Record<string, unknown> }>).Card!.fields;
    expect(Object.keys(fields).filter((k) => k !== "items")).toEqual(["title", "body", "padding", "background", "tag"]);
    expect(sectionOf(fields.title)).toEqual({ title: "Content", start: true, first: true });
    expect(sectionOf(fields.body)).toEqual({ title: "Content", start: false, first: false });
    expect(sectionOf(fields.padding)).toMatchObject({ title: "Spacing", start: true });
    expect(sectionOf(fields.tag)).toMatchObject({ title: "Advanced", start: true });
    expect(sectionOf(fields.items)).toBeUndefined();
    expect(sectionOf((config.root!.fields as Record<string, unknown>).title)).toMatchObject({ title: "Content", start: true });
  });

  it("section start renders a caret header that collapses the section's fields", () => {
    const start = { type: "text", metadata: { pagekit: { __section: { title: "Spacing", start: true, first: false } } } };
    const next = { type: "text", metadata: { pagekit: { __section: { title: "Spacing", start: false, first: false } } } };
    render(<>
      <SectionScope field={start}><input aria-label="a" /></SectionScope>
      <SectionScope field={next}><input aria-label="b" /></SectionScope>
      <SectionScope field={{ type: "text" }}><input aria-label="plain" /></SectionScope>
    </>);
    const header = screen.getByRole("button", { name: "Spacing" });
    expect(header.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(header);
    expect(header.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByLabelText("a")).toBeNull();
    expect(screen.queryByLabelText("b")).toBeNull();
    expect(screen.getByLabelText("plain")).toBeTruthy();
    fireEvent.click(header);
    expect(screen.getByLabelText("b")).toBeTruthy();
  });
});
