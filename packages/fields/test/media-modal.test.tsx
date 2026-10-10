import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { MediaAdapter, MediaItem } from "@pagekitjs/core";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { MediaSourcesProvider, useMediaPicker, type MediaPickOptions } from "../src/media";

const item = (i: number, extra: Partial<MediaItem> = {}): MediaItem => ({ id: `m${i}`, src: `https://cdn.test/${i}.png`, type: "image", name: `photo-${i}.png`, alt: `Photo ${i}`, createdAt: new Date(2026, 0, i).toISOString(), ...extra });
function lib(items: MediaItem[], extra: Partial<MediaAdapter> = {}): MediaAdapter {
  let all = [...items];
  return {
    list: vi.fn(async (q = {}) => {
      const f = all.filter((i) => !q.search || i.name!.includes(q.search));
      const start = q.cursor ? Number(q.cursor) : 0;
      const lim = q.limit ?? 40;
      return { items: f.slice(start, start + lim), ...(start + lim < f.length ? { cursor: String(start + lim) } : {}) };
    }),
    update: vi.fn(async (id, p) => { all = all.map((i) => (i.id === id ? { ...i, ...p } as MediaItem : i)); return all.find((i) => i.id === id)!; }),
    remove: vi.fn(async (id) => { all = all.filter((i) => i.id !== id); }),
    ...extra,
  };
}

function Harness({ media, options = {}, onPicked }: { media: MediaAdapter; options?: MediaPickOptions; onPicked: (v: MediaItem[] | null) => void }) {
  const { pick, modal } = useMediaPicker(media, null);
  const [n, setN] = useState(0);
  return (
    <>
      <button onClick={async () => { setN(n + 1); onPicked(await pick(options)); }}>open</button>
      {modal}
    </>
  );
}

const open = async () => {
  fireEvent.click(screen.getByRole("button", { name: "open" }));
  // The modal is a lazy chunk: the first import can be slow on a cold CI worker.
  return screen.findByRole("dialog", { name: "Media library" }, { timeout: 10_000 });
};

describe("media modal (#22)", () => {
  it("lists media, selects one and resolves pick() with it", async () => {
    const onPicked = vi.fn();
    render(<Harness media={lib([item(1), item(2)])} onPicked={onPicked} />);
    await open();
    fireEvent.click(await screen.findByRole("option", { name: "Photo 2" }));
    expect((screen.getByRole("option", { name: "Photo 2" })).getAttribute("aria-selected")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Select" }));
    await waitFor(() => expect(onPicked).toHaveBeenCalledWith([expect.objectContaining({ id: "m2" })]));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("cancel resolves null; Upload/From link tabs only appear when the adapter supports them", async () => {
    const onPicked = vi.fn();
    render(<Harness media={lib([item(1)])} onPicked={onPicked} />);
    await open();
    expect(screen.queryByRole("tab", { name: "Upload" })).toBeNull();
    expect(screen.queryByRole("tab", { name: "From link" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(onPicked).toHaveBeenCalledWith(null));
  });

  it("paginates with Load more and searches", async () => {
    const media = lib(Array.from({ length: 45 }, (_, i) => item(i + 1)));
    render(<Harness media={media} onPicked={() => {}} />);
    await open();
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(40));
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(45));
    fireEvent.change(screen.getByRole("searchbox", { name: "Search media" }), { target: { value: "photo-7" } });
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(1));
  });

  it("multiple: numbered selection; requireAlt blocks images without alt; alt edits persist through update", async () => {
    const onPicked = vi.fn();
    const media = lib([item(1, { alt: "" }), item(2)]);
    render(<Harness media={media} options={{ multiple: true, requireAlt: true }} onPicked={onPicked} />);
    await open();
    fireEvent.click(await screen.findByRole("option", { name: "photo-1.png" }));
    fireEvent.click(screen.getByRole("option", { name: "Photo 2" }));
    expect(screen.getByRole("button", { name: "Insert" })).toHaveProperty("disabled", true);
    fireEvent.click(screen.getByRole("option", { name: "Photo 2" }));
    fireEvent.click(screen.getByRole("option", { name: "Photo 2" }));
    // Last selected is Photo 2; select photo-1 again to edit its alt in the details pane.
    fireEvent.click(screen.getByRole("option", { name: "photo-1.png" }));
    fireEvent.click(screen.getByRole("option", { name: "photo-1.png" }));
    const alt = screen.getByLabelText("Alt text");
    fireEvent.change(alt, { target: { value: "A cat" } });
    fireEvent.blur(alt);
    await waitFor(() => expect(media.update).toHaveBeenCalledWith("m1", { alt: "A cat" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Insert" })).toHaveProperty("disabled", false));
    fireEvent.click(screen.getByRole("button", { name: "Insert" }));
    await waitFor(() => expect(onPicked).toHaveBeenCalledWith([expect.objectContaining({ id: "m1", alt: "A cat" }), expect.objectContaining({ id: "m2" })]));
  });

  it("uploads with progress and cancel", async () => {
    let release!: () => void;
    const upload = vi.fn((file: File, o: { onProgress?(p: number): void; signal?: AbortSignal } = {}) => new Promise<MediaItem>((res, rej) => {
      o.onProgress?.(0.5);
      o.signal?.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError")));
      release = () => res(item(9, { name: file.name, alt: "new" }));
    }));
    render(<Harness media={lib([], { upload })} onPicked={() => {}} />);
    await open();
    fireEvent.click(screen.getByRole("tab", { name: "Upload" }));
    const input = screen.getByLabelText("Choose files");
    fireEvent.change(input, { target: { files: [new File(["x"], "a.png", { type: "image/png" })] } });
    expect((await screen.findByRole("progressbar", { name: "a.png upload" })).getAttribute("aria-valuenow")).toBe("50");
    fireEvent.click(screen.getByRole("button", { name: "Cancel a.png" }));
    await screen.findByText("Cancelled");
    fireEvent.change(input, { target: { files: [new File(["x"], "b.png", { type: "image/png" })] } });
    await act(async () => release());
    expect((await screen.findByRole("option", { name: "new" })).getAttribute("aria-selected")).toBe("true");
  });

  it("custom sources render as tabs and can resolve the pick", async () => {
    const onPicked = vi.fn();
    render(
      <MediaSourcesProvider sources={[{ id: "stock", label: "Stock", render: ({ select }) => <button onClick={() => select([item(5)])}>use stock</button> }]}>
        <Harness media={lib([])} onPicked={onPicked} />
      </MediaSourcesProvider>,
    );
    await open();
    fireEvent.click(screen.getByRole("tab", { name: "Stock" }));
    fireEvent.click(screen.getByRole("button", { name: "use stock" }));
    await waitFor(() => expect(onPicked).toHaveBeenCalledWith([expect.objectContaining({ id: "m5" })]));
  });
});
