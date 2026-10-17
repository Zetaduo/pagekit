import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { parseStandard } from "@pagekitjs/core";
import { RichTextInput, richTextField, richTextValue } from "../src";

// jsdom has no layout: ProseMirror's scrollIntoView after focus() needs rects.
const rect = () => ({ x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, toJSON: () => ({}) }) as DOMRect;
for (const proto of [Range.prototype, Text.prototype as unknown as Element, Element.prototype]) {
  (proto as unknown as { getClientRects: () => DOMRect[] }).getClientRects ??= () => [rect()];
  (proto as unknown as { getBoundingClientRect: () => DOMRect }).getBoundingClientRect ??= rect;
}
document.elementFromPoint ??= () => null;

const ctx = { portalContainer: null };
const field = { type: "rich-text", label: "Body" };
const doc = (text: string) => ({ type: "doc" as const, content: [{ type: "paragraph", content: [{ type: "text", text }] }] });
const content = async () => (await screen.findByRole("textbox", { name: "Body" }, { timeout: 10_000 }));

describe("rich-text field", () => {
  it("loads lazily and shows a legacy plain string as one paragraph per line", async () => {
    render(<RichTextInput field={field} name="body" value={"First\nSecond"} onChange={() => {}} ctx={ctx} />);
    const box = await content();
    expect([...box.querySelectorAll("p")].map((p) => p.textContent)).toEqual(["First", "Second"]);
    expect(screen.getByRole("toolbar", { name: "Body formatting" })).toBeTruthy();
    for (const name of ["Bold", "Italic", "Underline", "Strikethrough", "Inline code", "Link", "Bulleted list", "Numbered list", "Quote", "Code block", "Align left", "Align center", "Align right", "Clear formatting"])
      expect(screen.getByRole("button", { name }), name).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Text style" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Insert image" })).toBeNull(); // no media adapter
  });

  it("formats and emits ProseMirror JSON", async () => {
    const onChange = vi.fn();
    render(<RichTextInput field={field} name="body" value={doc("Hello")} onChange={onChange} ctx={ctx} />);
    await content();
    fireEvent.change(screen.getByRole("combobox", { name: "Text style" }), { target: { value: "2" } });
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(onChange.mock.lastCall![0]).toEqual({ type: "doc", content: [{ type: "heading", attrs: { level: 2, textAlign: null }, content: [{ type: "text", text: "Hello" }] }] });
    fireEvent.click(screen.getByRole("button", { name: "Bulleted list" }));
    await waitFor(() => expect(JSON.stringify(onChange.mock.lastCall![0])).toContain("bulletList"));
    expect(screen.getByRole("button", { name: "Bulleted list" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("handles Ctrl/Cmd+Z in the field without also triggering Puck's document-level undo", async () => {
    const onChange = vi.fn();
    const outside = vi.fn();
    document.addEventListener("keydown", outside);
    try {
      render(<RichTextInput field={field} name="body" value={doc("Hello")} onChange={onChange} ctx={ctx} />);
      const box = await content();
      fireEvent.change(screen.getByRole("combobox", { name: "Text style" }), { target: { value: "2" } });
      await waitFor(() => expect(box.querySelector("h2")).not.toBeNull());
      fireEvent.keyDown(box, { key: "z", code: "KeyZ", ctrlKey: true });
      await waitFor(() => expect(box.querySelector("h2")).toBeNull());
      expect(box.querySelector("p")?.textContent).toBe("Hello");
      expect(outside).not.toHaveBeenCalled(); // the field's undo ran; Puck's must not run as well
      fireEvent.keyDown(box, { key: "y", code: "KeyY", ctrlKey: true });
      await waitFor(() => expect(box.querySelector("h2")).not.toBeNull());
      expect(outside).not.toHaveBeenCalled();
      fireEvent.keyDown(box, { key: "z", code: "KeyZ", ctrlKey: true });
      await waitFor(() => expect(box.querySelector("h2")).toBeNull());
      // Nothing left to undo in the field: the key press bubbles so Puck's history can take it.
      fireEvent.keyDown(box, { key: "z", code: "KeyZ", metaKey: true });
      expect(outside).toHaveBeenCalledTimes(1);
    } finally {
      document.removeEventListener("keydown", outside);
    }
  });

  it("applies outside value changes and hides the toolbar when read-only", async () => {
    const { rerender } = render(<RichTextInput field={field} name="body" value={doc("A")} onChange={() => {}} ctx={ctx} />);
    expect((await content()).textContent).toBe("A");
    rerender(<RichTextInput field={field} name="body" value={doc("B")} onChange={() => {}} ctx={ctx} readOnly />);
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Body" }).textContent).toBe("B"));
    expect(screen.queryByRole("toolbar")).toBeNull();
    expect(screen.getByRole("textbox", { name: "Body" }).getAttribute("contenteditable")).toBe("false");
  });

  it("offers image insertion only with a media adapter", async () => {
    const media = { list: async () => ({ items: [] }) };
    render(<RichTextInput field={field} name="body" value="" onChange={() => {}} ctx={{ ...ctx, transport: { media } }} />);
    await content();
    expect(screen.getByRole("button", { name: "Insert image" })).toBeTruthy();
  });

  it("validates values: strings (legacy), documents, null; rejects junk", () => {
    expect(richTextField.type).toBe("rich-text");
    expect(parseStandard(richTextValue, "plain")).toBe("plain");
    expect(parseStandard(richTextValue, doc("x"))).toEqual(doc("x"));
    expect(parseStandard(richTextValue, null)).toBeNull();
    expect(() => parseStandard(richTextValue, { type: "paragraph" })).toThrow();
    expect(() => parseStandard(richTextValue, { type: "doc", content: [{ type: 1 }] })).toThrow();
  });
});
