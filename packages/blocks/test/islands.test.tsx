import { describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach } from "vitest";
import { FormIsland, TabsIsland } from "../src/islands";

afterEach(cleanup);

describe("islands", () => {
  it("Tabs: ARIA tabs with arrow-key navigation", () => {
    render(<TabsIsland variant="underline" editing={false} labels={["A", "B", "C"]} panels={[<p key="a">PA</p>, <p key="b">PB</p>, <p key="c">PC</p>]} />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs[0]!.getAttribute("aria-selected")).toBe("true");
    expect(screen.getByText("PB").closest("[role=tabpanel]")!.hasAttribute("hidden")).toBe(true);
    tabs[0]!.focus();
    fireEvent.keyDown(tabs[0]!, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(tabs[2]);
    expect(screen.getByText("PC").closest("[role=tabpanel]")!.hasAttribute("hidden")).toBe(false);
    fireEvent.click(tabs[1]!);
    expect(tabs[1]!.getAttribute("aria-selected")).toBe("true");
  });
  it("Form: the host submit handler receives the form id and data; success replaces the form", async () => {
    const onSubmit = vi.fn(async () => {});
    render(<FormIsland formId="contact" onSubmit={onSubmit} editing={false} success="Thanks!" submitLabel="Send"><input name="email" defaultValue="a@b.co" /><input type="checkbox" name="topics" value="x" defaultChecked /><input type="checkbox" name="topics" value="y" defaultChecked /></FormIsland>);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Send" })); });
    expect(onSubmit).toHaveBeenCalledWith({ formId: "contact", data: { email: "a@b.co", topics: ["x", "y"] } });
    expect(screen.getByRole("status").textContent).toBe("Thanks!");
  });
  it("Form: a rejected handler shows the error; editing never submits", async () => {
    const onSubmit = vi.fn(async () => { throw new Error("Nope"); });
    const { unmount } = render(<FormIsland formId="f" onSubmit={onSubmit} editing={false} success="ok" submitLabel="Send"><input name="a" /></FormIsland>);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Send" })); });
    expect(screen.getByRole("alert").textContent).toBe("Nope");
    unmount();
    const h2 = vi.fn();
    render(<FormIsland formId="f" onSubmit={h2} editing success="ok" submitLabel="Send"><input name="a" /></FormIsland>);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Send" })); });
    expect(h2).not.toHaveBeenCalled();
  });
});
