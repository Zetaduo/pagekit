import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createPagekit, defineComponent, migratePage, type Data } from "@pagekitjs/core";
import { memoryStorage, transportFromStorage, type Transport } from "@pagekitjs/persistence";
import { PageEditor } from "../src/PageEditor";
import { createPersistenceController } from "../src/persistence/controller";
import { withMissingComponents } from "../src/missing";

const reveal = () => document.querySelectorAll<HTMLElement>(".Puck").forEach((e) => (e.style.visibility = "visible"));

const Heading = defineComponent<{ text: string }>({
  name: "Heading",
  version: 2,
  migrations: { 2: (p) => ({ ...p, text: p.title ?? p.text }) },
  fields: { text: { type: "text" } },
  defaultProps: { text: "Hello" },
  render: ({ text }) => <h2>{text}</h2>,
});
const kit = createPagekit({ components: [Heading] });
const v1 = (title: string): Data => ({ root: { props: {} }, content: [{ type: "Heading", props: { id: "h", title } }] }) as unknown as Data;

describe("controller: migrate on read, versions on save, replace", () => {
  it("prepares loaded pages, sends kit versions, and replace() autosaves a new revision", async () => {
    const storage = memoryStorage();
    const page = await storage.create({ title: "A", slug: "a", data: v1("Old") });
    const base = transportFromStorage(storage);
    const transport: Transport = { ...base, saveDraft: vi.fn(base.saveDraft) };
    const c = createPersistenceController({ transport, pageId: page.id, debounceMs: 5, prepare: (p) => migratePage(p, kit), components: kit.versions });
    await c.load();
    expect(c.getState().data!.content[0]!.props).toMatchObject({ text: "Old" });
    expect(c.isDirty()).toBe(false); // read repair: saved with the next edit, not immediately
    const v = c.getState().dataVersion;
    c.replace({ root: { props: {} }, content: [{ type: "Heading", props: { id: "h", text: "Restored" } }] } as Data);
    expect(c.getState().dataVersion).toBe(v + 1);
    await c.flush();
    expect(transport.saveDraft).toHaveBeenCalledWith(page.id, expect.objectContaining({ components: { Heading: 2 } }));
    expect((await storage.get(page.id))!.components).toEqual({ Heading: 2 });
  });
});

describe("withMissingComponents", () => {
  it("adds hidden placeholder configs only for unknown types", () => {
    const data = { root: { props: {} }, content: [{ type: "Gone", props: { id: "g", a: 1 } }, { type: "Heading", props: { id: "h", text: "x" } }] } as Data;
    const cfg = withMissingComponents(kit.editorConfig, data);
    expect(Object.keys(cfg.components).sort()).toEqual(["Gone", "Heading"]);
    expect((cfg.categories as Record<string, { visible?: boolean }>)._pagekitMissing!.visible).toBe(false);
    expect(withMissingComponents(kit.editorConfig, { root: { props: {} }, content: [] } as Data)).toBe(kit.editorConfig);
  });
});

describe("<PageEditor> versioning", () => {
  it("renders migrated data, a Missing block placeholder, and restores a revision from History", async () => {
    const storage = memoryStorage();
    const page = await storage.create({ title: "Home", slug: "home", data: { root: { props: {} }, content: [{ type: "Heading", props: { id: "h", title: "From v1" } }, { type: "Carousel", props: { id: "c", slides: 3 } }] } as unknown as Data });
    await storage.saveDraft(page.id, { data: { root: { props: {} }, content: [{ type: "Heading", props: { id: "h", text: "Second" } }] } as Data, components: { Heading: 2 } }, 1);
    const transport = transportFromStorage(storage);
    render(<div style={{ height: 800 }}><PageEditor iframe={false} kit={kit} transport={transport} pageId={page.id} autosave={{ debounceMs: 10 }} /></div>);
    await waitFor(() => expect(document.querySelector("#pk-tab-insert")).not.toBeNull());
    reveal();
    expect(await screen.findByText("Second")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Revision history" }));
    const dialog = await screen.findByRole("dialog", { name: "Revision history" });
    const list = within(dialog).getByRole("list", { name: "Revision history" });
    await waitFor(() => expect(within(list).getAllByRole("listitem")).toHaveLength(2));
    expect(within(list).getByText("Current")).toBeTruthy();
    fireEvent.click(within(list).getByRole("button", { name: "Restore r1" }));

    // r1 had the v1 Heading (migrated on restore) and an unknown Carousel (kept, shown as a placeholder).
    expect(await screen.findByText("From v1")).toBeTruthy();
    expect(document.querySelector('[data-pk-missing="Carousel"]')?.textContent).toContain("1 prop kept");
    await waitFor(async () => expect((await storage.get(page.id))!.revision).toBe(3), { timeout: 3000 });
    const saved = (await storage.get(page.id))!;
    expect(saved.draft.content.map((n) => n.type)).toEqual(["Heading", "Carousel"]);
    expect(saved.draft.content[1]!.props).toMatchObject({ slides: 3 });
    expect(saved.components).toEqual({ Heading: 2 });
  });
});
