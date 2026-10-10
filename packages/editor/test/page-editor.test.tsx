import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

// Puck renders its root with inline `visibility: hidden` and reveals it from its own stylesheet, which jsdom
// doesn't load; reveal it so role queries see the shell.
const reveal = () => document.querySelectorAll<HTMLElement>(".Puck").forEach((e) => (e.style.visibility = "visible"));
import { createPagekit, defineComponent, type Data } from "@pagekitjs/core";
import { memoryStorage, transportFromStorage, type Transport } from "@pagekitjs/persistence";
import { PageEditor } from "../src/PageEditor";
import { matchComponent } from "../src/shell/InsertPanel";
import { resolveStrings } from "../src/strings";

const Heading = defineComponent<{ text: string }>({
  name: "Heading", category: "typography", icon: "heading", keywords: ["title", "h1"], description: "A heading",
  fields: { text: { type: "text" } },
  defaultProps: { text: "Hello" },
  render: ({ text }) => <h2>{text}</h2>,
});
const Spacer = defineComponent<{ size: number }>({
  name: "Spacer", category: "layout", icon: "space",
  fields: { size: { type: "number" } },
  defaultProps: { size: 8 },
  render: () => <div />,
});
const Secret = defineComponent<object>({ name: "Secret", category: "hidden", fields: {}, render: () => <div /> });

const kit = createPagekit({
  components: [Heading, Spacer, Secret],
  categories: { layout: { title: "Layout" }, typography: { title: "Type" }, hidden: { defaultExpanded: false } },
  pageMeta: { description: { type: "textarea", label: "SEO description" } },
});

async function setup(opts: { publish?: boolean } = {}) {
  const storage = memoryStorage();
  const page = await storage.create({ title: "Home", slug: "home", data: { root: { props: {} }, content: [{ type: "Heading", props: { id: "Heading-1", text: "Hi" } }] } as Data });
  const base = transportFromStorage(storage);
  const transport: Transport = { ...base, saveDraft: vi.fn(base.saveDraft), publish: vi.fn(base.publish) };
  const onExit = vi.fn();
  const utils = render(
    <div style={{ height: 800 }}>
      <PageEditor iframe={false} kit={kit} transport={transport} pageId={page.id} onExit={onExit} autosave={{ debounceMs: 20 }}
        permissions={{ publish: opts.publish !== false }}
        slots={{ headerEnd: <span data-testid="slot-end" /> }}
        dictionary={{ "pagekit.tabs.layers": "Calques" }} />
    </div>,
  );
  await waitFor(() => expect(document.querySelector("#pk-tab-insert")).not.toBeNull());
  reveal();
  return { ...utils, storage, page, transport, onExit };
}

describe("<PageEditor> shell", () => {
  it("loads the page through the Transport and renders the composed shell (no Puck default chrome)", async () => {
    const { onExit, container } = await setup();
    expect(container.querySelector(".pagekit__root.pagekit__editor")).not.toBeNull();
    expect(screen.getByText("Home")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Calques" })).toBeTruthy(); // dictionary override
    expect(screen.getByTestId("slot-end")).toBeTruthy();
    expect(screen.getByRole("radiogroup", { name: "Viewport" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Exit editor" }));
    expect(onExit).toHaveBeenCalled();
  });

  it("Insert panel: categories in order, defaultExpanded honoured, search by keyword, manifest icons", async () => {
    await setup();
    const panel = screen.getByRole("complementary", { name: "Insert" });
    const sections = within(panel).getAllByRole("region").map((s) => s.getAttribute("aria-label"));
    expect(sections).toEqual(["Layout", "Type", "Hidden"]);
    await within(panel).findByRole("button", { name: /Spacer/ }); // draggables mount async
    expect(within(panel).queryByRole("button", { name: /Secret/ })).toBeNull(); // collapsed by default
    fireEvent.change(within(panel).getByRole("searchbox"), { target: { value: "h1" } });
    expect(await within(panel).findByRole("button", { name: /Heading/ })).toBeTruthy();
    expect(within(panel).queryByRole("button", { name: /Spacer/ })).toBeNull();
  });

  it("Enter on an Insert row adds the block at the end and autosaves the draft", async () => {
    const { storage, page, transport } = await setup();
    const row = await screen.findByRole("button", { name: /Spacer/ });
    act(() => row.focus());
    fireEvent.keyDown(row, { key: "Enter" });
    await waitFor(() => expect(transport.saveDraft).toHaveBeenCalled(), { timeout: 3000 });
    await waitFor(async () => expect((await storage.get(page.id))!.draft.content.map((c) => c.type)).toEqual(["Heading", "Spacer"]));
    await waitFor(() => expect(document.querySelector("[data-pk-save-status]")?.getAttribute("data-pk-save-status")).toBe("saved"));
  });

  it("Page tab: schema-driven meta fields bound to the envelope, validated, saved with drafts", async () => {
    const { storage, page } = await setup();
    fireEvent.click(screen.getByRole("tab", { name: "Page" }));
    const form = screen.getByRole("form", { name: "Page settings" });
    const title = within(form).getAllByRole("textbox")[0] as HTMLInputElement;
    expect(title.value).toBe("Home");
    fireEvent.change(title, { target: { value: "" } });
    expect(within(form).getByRole("alert").textContent).toBe("Required");
    fireEvent.change(title, { target: { value: "Welcome" } });
    expect(within(form).getByText("SEO description")).toBeTruthy();
    await waitFor(async () => expect((await storage.get(page.id))!.meta.title).toBe("Welcome"), { timeout: 3000 });
    expect(screen.getAllByText("Welcome").length).toBeGreaterThan(0); // header title follows meta
  });

  it("Publish saves then publishes; hidden without the publish permission", async () => {
    const { storage, page, unmount } = await setup();
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));
    await waitFor(async () => expect((await storage.get(page.id))!.published).toBeTruthy());
    unmount();
    await setup({ publish: false });
    expect(screen.queryByRole("button", { name: "Publish" })).toBeNull();
  });

  it("shows the conflict bar when someone else saved, and Reload adopts their version", async () => {
    const { storage, page } = await setup();
    await storage.saveDraft(page.id, { data: { root: { props: {} }, content: [] }, meta: { title: "Theirs" } }, page.revision);
    fireEvent.click(screen.getByRole("tab", { name: "Page" }));
    fireEvent.change(within(screen.getByRole("form", { name: "Page settings" })).getAllByRole("textbox")[0]!, { target: { value: "Mine" } });
    const bar = await screen.findByText(/changed somewhere else/, {}, { timeout: 3000 });
    expect(bar).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Reload" }));
    await waitFor(() => expect(screen.queryByText(/changed somewhere else/)).toBeNull());
    expect(screen.getAllByText("Theirs").length).toBeGreaterThan(0);
  });

  it("layout='puck' falls back to Puck's default UI inside the scoped wrapper", () => {
    const { container } = render(<PageEditor kit={kit} layout="puck" initialData={{ root: { props: {} }, content: [] }} />);
    expect(container.querySelector(".pagekit__root [data-pk-shell]")).toBeNull();
    expect(container.querySelector(".pagekit__root")).not.toBeNull();
  });
});

describe("helpers", () => {
  it("matchComponent searches label, name, keywords, description", () => {
    const m = { name: "Heading", label: "Heading", keywords: ["title"], description: "Big text" };
    expect(matchComponent(m, "TIT")).toBe(true);
    expect(matchComponent(m, "big")).toBe(true);
    expect(matchComponent(m, "zzz")).toBe(false);
  });
  it("resolveStrings only takes pagekit.* overrides", () => {
    expect(resolveStrings({ "pagekit.action.publish": "Publier", foo: "x" })["pagekit.action.publish"]).toBe("Publier");
  });
});
