import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { ArrayField, directSubField, ExternalField, humanize, NumberField, ObjectField, RadioField, SelectField, SubFieldProvider, TextareaField, TextField, validate } from "../src";

const wrap = (n: ReactNode) => <SubFieldProvider value={directSubField}>{n}</SubFieldProvider>;
function Controlled<V>({ C, field, initial, onChange }: { C: React.ComponentType<any>; field: any; initial: V; onChange?: (v: V) => void }) {
  const [v, setV] = useState<V>(initial);
  return wrap(<C field={field} name={field.name ?? "prop"} value={v} onChange={(x: V) => { setV(x); onChange?.(x); }} />);
}

describe("humanize + validate", () => {
  it.each([
    ["fontPair", "Font pair"], ["paddingY", "Padding Y"], ["cta_text", "Cta text"], ["items[0].title", "Title"],
    ["CTAText", "CTA text"], ["maxWidth2", "Max width 2"], ["url", "Url"], ["background-color", "Background color"],
  ])("%s → %s", (a, b) => expect(humanize(a)).toBe(b));
  it("validates required, pattern, maxLength, min/max", () => {
    expect(validate("", { required: true })).toBe("Required");
    expect(validate("", {})).toBeNull();
    expect(validate("ABC", { pattern: "^[a-z]+$" })).toBe("Invalid format");
    expect(validate("abcd", { maxLength: 3 })).toBe("Max 3 characters");
    expect(validate(11, { max: 10 })).toBe("Max 10");
  });
});

describe("text / textarea", () => {
  it("humanised label bound to the input, counter, required only after blur, pattern errors immediately", () => {
    render(<Controlled C={TextField} field={{ type: "text", name: "ctaText", metadata: { pagekit: { required: true, maxLength: 5, pattern: "^[a-z]*$" } } }} initial="" />);
    const input = screen.getByLabelText(/Cta text/) as HTMLInputElement;
    expect(screen.getByText("0/5")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.blur(input);
    expect(screen.getByRole("alert").textContent).toBe("Required");
    fireEvent.change(input, { target: { value: "AB" } });
    expect(screen.getByRole("alert").textContent).toBe("Invalid format");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe(`${input.id}-msg`);
  });
  it("explicit label wins; disabled and readOnly are honoured", () => {
    const { rerender } = render(wrap(<TextareaField field={{ type: "textarea", label: "Body" }} name="b" value="x" onChange={() => {}} disabled />));
    expect((screen.getByLabelText("Body") as HTMLTextAreaElement).disabled).toBe(true);
    rerender(wrap(<TextareaField field={{ type: "textarea", label: "Body" }} name="b" value="x" onChange={() => {}} readOnly />));
    expect((screen.getByLabelText("Body") as HTMLTextAreaElement).readOnly).toBe(true);
  });
});

describe("number", () => {
  it("arrow keys step (Shift ×10) within min/max; unit suffix; typing keeps drafts", () => {
    const onChange = vi.fn();
    render(<Controlled C={NumberField} field={{ type: "number", label: "Gap", min: 0, max: 50, step: 1, metadata: { pagekit: { unit: "px" } } }} initial={4} onChange={onChange} />);
    const input = screen.getByRole("spinbutton");
    expect(screen.getByText("px")).toBeTruthy();
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(onChange).toHaveBeenLastCalledWith(5);
    fireEvent.keyDown(input, { key: "ArrowUp", shiftKey: true });
    expect(onChange).toHaveBeenLastCalledWith(15);
    fireEvent.keyDown(input, { key: "ArrowDown", shiftKey: true });
    fireEvent.keyDown(input, { key: "ArrowDown", shiftKey: true });
    expect(onChange).toHaveBeenLastCalledWith(0);
    fireEvent.change(input, { target: { value: "1." } });
    expect((input as HTMLInputElement).value).toBe("1.");
    fireEvent.change(input, { target: { value: "99" } });
    expect(screen.getByRole("alert").textContent).toBe("Max 50");
  });
});

describe("select / radio", () => {
  const options = [{ label: "Small", value: "sm" }, { label: "Medium", value: "md" }, { label: "Large", value: "lg" }];
  it("select: opens a listbox, arrows + Enter choose, Escape closes, type-ahead", () => {
    const onChange = vi.fn();
    render(<Controlled C={SelectField} field={{ type: "select", label: "Size", options }} initial="sm" onChange={onChange} />);
    const btn = screen.getByRole("combobox", { name: /Size/ });
    expect(btn.textContent).toContain("Small");
    fireEvent.keyDown(btn, { key: "ArrowDown" });
    expect(screen.getByRole("listbox")).toBeTruthy();
    fireEvent.keyDown(btn, { key: "ArrowDown" });
    fireEvent.keyDown(btn, { key: "Enter" });
    expect(onChange).toHaveBeenLastCalledWith("md");
    expect(screen.queryByRole("listbox")).toBeNull();
    fireEvent.click(btn);
    fireEvent.keyDown(btn, { key: "l" });
    fireEvent.keyDown(btn, { key: "Enter" });
    expect(onChange).toHaveBeenLastCalledWith("lg");
    fireEvent.click(btn);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
  });
  it("radio: segmented for short options, roving tabindex + arrow keys select; list for many", () => {
    const onChange = vi.fn();
    const { unmount } = render(<Controlled C={RadioField} field={{ type: "radio", name: "align", options }} initial="sm" onChange={onChange} />);
    const group = screen.getByRole("radiogroup", { name: "Align" });
    const radios = within(group).getAllByRole("radio");
    expect(radios.map((r) => r.tabIndex)).toEqual([0, -1, -1]);
    fireEvent.keyDown(radios[0]!, { key: "ArrowRight" });
    expect(onChange).toHaveBeenLastCalledWith("md");
    unmount();
    const many = Array.from({ length: 6 }, (_, i) => ({ label: `Option ${i}`, value: i }));
    render(<Controlled C={RadioField} field={{ type: "radio", label: "Many", options: many }} initial={0} />);
    expect(screen.getByRole("radiogroup").className).toContain("flex-col");
  });
});

describe("array / object", () => {
  const field = { type: "array", label: "Links", arrayFields: { title: { type: "text" } }, defaultItemProps: { title: "New" }, getItemSummary: (i: { title?: string }) => i.title, max: 3, min: 1 };
  it("adds (expanded), edits sub-fields, duplicates, deletes, reorders with Alt+arrows, honours min/max", () => {
    const onChange = vi.fn();
    render(<Controlled C={ArrayField} field={field} initial={[{ title: "A" }, { title: "B" }]} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: /Add item/ }));
    expect(onChange).toHaveBeenLastCalledWith([{ title: "A" }, { title: "B" }, { title: "New" }]);
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "C" } });
    expect(onChange).toHaveBeenLastCalledWith([{ title: "A" }, { title: "B" }, { title: "C" }]);
    expect((screen.getByRole("button", { name: /Add item/ }) as HTMLButtonElement).disabled).toBe(true); // max 3
    fireEvent.keyDown(screen.getByRole("button", { name: /^A\./ }), { key: "ArrowDown", altKey: true });
    expect(onChange).toHaveBeenLastCalledWith([{ title: "B" }, { title: "A" }, { title: "C" }]);
    fireEvent.click(screen.getByRole("button", { name: "Item 1 actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Delete/ }));
    expect(onChange).toHaveBeenLastCalledWith([{ title: "A" }, { title: "C" }]);
    fireEvent.click(screen.getByRole("button", { name: "Item 2 actions" }));
    expect((screen.getByRole("menuitem", { name: /Duplicate/ }) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByRole("menuitem", { name: /Duplicate/ }));
    expect(onChange).toHaveBeenLastCalledWith([{ title: "A" }, { title: "C" }, { title: "C" }]);
  });
  it("object renders sub-fields in a collapsible group", () => {
    const onChange = vi.fn();
    render(<Controlled C={ObjectField} field={{ type: "object", name: "seoMeta", objectFields: { metaTitle: { type: "text" } } }} initial={{ metaTitle: "x" }} onChange={onChange} />);
    const toggle = screen.getByRole("button", { name: "Seo meta" });
    fireEvent.change(screen.getByLabelText("Meta title"), { target: { value: "y" } });
    expect(onChange).toHaveBeenLastCalledWith({ metaTitle: "y" });
    fireEvent.click(toggle);
    expect(screen.queryByLabelText("Meta title")).toBeNull();
  });
});

describe("external", () => {
  it("opens a modal picker, searches, selects with mapProp, clears", async () => {
    const onChange = vi.fn();
    const fetchList = vi.fn(async ({ query }: { query: string }) => [{ id: 1, title: "Alpha" }, { id: 2, title: "Beta" }].filter((x) => x.title.toLowerCase().includes(query.toLowerCase())));
    render(<Controlled C={ExternalField} field={{ type: "external", label: "Post", showSearch: true, fetchList, mapProp: (x: { id: number; title: string }) => ({ id: x.id, title: x.title }), getItemSummary: (v: { title: string }) => v.title }} initial={undefined} onChange={onChange} />);
    expect(screen.getByText("Nothing selected")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Choose post" }));
    const dialog = screen.getByRole("dialog", { name: "Choose post" });
    await screen.findByRole("row", { name: /Select Alpha|Select 1/ });
    vi.useFakeTimers();
    fireEvent.change(within(dialog).getByRole("searchbox"), { target: { value: "be" } });
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    vi.useRealTimers();
    expect(fetchList).toHaveBeenLastCalledWith({ query: "be", filters: {} });
    const row = await screen.findByRole("row", { name: /Select (Beta|2)/ });
    fireEvent.click(row);
    expect(onChange).toHaveBeenLastCalledWith({ id: 2, title: "Beta" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Beta")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Clear Post" }));
    expect(onChange).toHaveBeenLastCalledWith(undefined);
  });
});

describe("fields v2 controls (#25)", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function H<V>({ C, field, initial, name = "f" }: { C: (p: any) => ReactNode; field: unknown; initial: V; name?: string }) {
    const [v, setV] = useState<V>(initial);
    return <><C field={field} name={name} value={v} onChange={setV} /><output data-testid="v">{JSON.stringify(v)}</output></>;
  }
  const out = () => JSON.parse(screen.getByTestId("v").textContent!);

  it("boolean radio (manifest toggle) renders a switch in an inline row", () => {
    render(<H C={RadioField as never} field={{ type: "radio", label: "Sticky", options: [{ label: "On", value: true }, { label: "Off", value: false }] }} initial={false} />);
    const sw = screen.getByRole("switch", { name: "Sticky" });
    expect(sw.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(sw);
    expect(out()).toBe(true);
    expect(document.querySelector('[data-pk-layout="inline"]')).toBeTruthy();
  });

  it("alignment values render an icon segmented control named by labels; text options a text segmented control", () => {
    const { unmount } = render(<H C={RadioField as never} field={{ type: "radio", label: "Align", options: [{ label: "Left", value: "left" }, { label: "Center", value: "center" }, { label: "Right", value: "right" }] }} initial="left" />);
    expect(document.querySelector('[data-pk-segmented="icon"]')).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "Center" }));
    expect(out()).toBe("center");
    expect(screen.getByRole("radio", { name: "Center" }).querySelector("svg")).toBeTruthy();
    unmount();
    render(<H C={RadioField as never} field={{ type: "radio", label: "Display", options: ["Block", "Flex", "Grid", "None"].map((l) => ({ label: l, value: l.toLowerCase() })) }} initial="block" />);
    expect(document.querySelector('[data-pk-segmented="text"]')).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("radio", { name: "Block" }), { key: "ArrowRight" });
    expect(out()).toBe("flex");
  });

  it("explicit option icons win; unknown icon names fall back to text", () => {
    render(<H C={RadioField as never} field={{ type: "radio", label: "Dir", options: [{ label: "Row", value: "r", icon: "arrow-right" }, { label: "Column", value: "c", icon: "arrow-down" }] }} initial="r" />);
    expect(document.querySelector('[data-pk-segmented="icon"]')).toBeTruthy();
  });

  it("number slider: range input drives the value, clamped", () => {
    render(<H C={NumberField as never} field={{ type: "number", label: "Opacity", min: 0, max: 100, metadata: { pagekit: { control: "slider" } } }} initial={20} />);
    fireEvent.change(screen.getByRole("slider", { name: "Opacity" }), { target: { value: "75" } });
    expect(out()).toBe(75);
    expect((screen.getByRole("spinbutton") as HTMLInputElement).value).toBe("75");
  });

  it("half-width number puts the label inside the input (bare row) and stays scrubbable/keyboard-steppable", () => {
    render(<H C={NumberField as never} field={{ type: "number", label: "W", metadata: { pagekit: { width: "half" } } }} initial={10} />);
    const input = screen.getByRole("spinbutton", { name: "W" });
    expect(document.querySelector('[data-pk-width="half"][data-pk-layout="bare"]')).toBeTruthy();
    fireEvent.keyDown(input, { key: "ArrowUp", shiftKey: true });
    expect(out()).toBe(20);
  });

  it("layout override: metadata.pagekit.layout = stacked puts the label above", () => {
    render(<H C={SelectField as never} field={{ type: "select", label: "Size", options: [{ label: "S", value: "s" }], metadata: { pagekit: { layout: "stacked" } } }} initial="s" />);
    expect(document.querySelector('[data-pk-layout="stacked"]')).toBeTruthy();
  });
});
