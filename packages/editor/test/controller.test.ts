import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Data } from "@puckeditor/core";
import { memoryStorage, transportFromStorage, type Transport } from "@pagekitjs/persistence";
import { createPersistenceController } from "../src/persistence/controller";

const data = (text: string): Data => ({ root: { props: {} }, content: [{ type: "Heading", props: { id: "h", text } }] });

async function setup(debounceMs = 100) {
  const storage = memoryStorage();
  const page = await storage.create({ title: "Home", slug: "home" });
  const base = transportFromStorage(storage);
  const transport: Transport = { ...base, saveDraft: vi.fn(base.saveDraft), publish: vi.fn(base.publish) };
  const c = createPersistenceController({ transport, pageId: page.id, debounceMs });
  await c.load();
  return { storage, page, transport, c };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("persistence controller", () => {
  it("loads, ignores no-op changes, debounces autosave and coalesces bursts into one save", async () => {
    const { c, transport, storage, page } = await setup();
    expect(c.getState()).toMatchObject({ phase: "ready", saveStatus: "idle", revision: page.revision });
    c.setData(page.draft); // Puck fires onChange on mount with identical data
    expect(c.getState().saveStatus).toBe("idle");
    c.setData(data("a"));
    c.setData(data("ab"));
    expect(c.getState().saveStatus).toBe("pending");
    await vi.advanceTimersByTimeAsync(99);
    expect(transport.saveDraft).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(transport.saveDraft).toHaveBeenCalledTimes(1);
    expect(c.getState().saveStatus).toBe("saved");
    expect((await storage.get(page.id))!.draft).toEqual(data("ab"));
    expect(c.getState().revision).toBe(page.revision + 1);
  });

  it("serialises saves: an edit during an in-flight save is saved right after with the new revision", async () => {
    const { c, transport, page } = await setup();
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const original = (transport.saveDraft as ReturnType<typeof vi.fn>).getMockImplementation() as (...a: unknown[]) => Promise<unknown>;
    (transport.saveDraft as ReturnType<typeof vi.fn>).mockImplementationOnce(async (...a: unknown[]) => { await gate; return original(...a); });
    c.setData(data("one"));
    const f = c.flush();
    await vi.advanceTimersByTimeAsync(0);
    expect(c.getState().saveStatus).toBe("saving");
    c.setData(data("two"));
    release();
    await f;
    expect(transport.saveDraft).toHaveBeenCalledTimes(2);
    const revs = (transport.saveDraft as ReturnType<typeof vi.fn>).mock.calls.map((x) => (x[1] as { revision: number }).revision);
    expect(revs).toEqual([page.revision, page.revision + 1]);
    expect(c.getState().saveStatus).toBe("saved");
  });

  it("meta edits save with the draft", async () => {
    const { c, storage, page } = await setup();
    c.setMeta({ title: "New title" });
    await c.flush();
    expect((await storage.get(page.id))!.meta.title).toBe("New title");
  });

  it("enters conflict on a stale revision, stops autosaving, and resolves by overwrite or reload", async () => {
    const { c, storage, page, transport } = await setup();
    await storage.saveDraft(page.id, { data: data("theirs") }, page.revision); // someone else saved
    c.setData(data("mine"));
    await expect(c.flush()).rejects.toThrow();
    expect(c.getState().saveStatus).toBe("conflict");
    c.setData(data("mine 2"));
    await vi.advanceTimersByTimeAsync(1000);
    expect(transport.saveDraft).toHaveBeenCalledTimes(1);
    await c.overwrite();
    expect((await storage.get(page.id))!.draft).toEqual(data("mine 2"));
    expect(c.getState().saveStatus).toBe("saved");

    await storage.saveDraft(page.id, { data: data("theirs again") }, c.getState().revision);
    c.setData(data("mine 3"));
    await expect(c.flush()).rejects.toThrow();
    const v = c.getState().dataVersion;
    await c.reload();
    expect(c.getState()).toMatchObject({ saveStatus: "idle", data: data("theirs again"), dataVersion: v + 1 });
  });

  it("publish flushes pending edits first, then publishes that revision", async () => {
    const { c, storage, page, transport } = await setup();
    c.setData(data("live"));
    await c.publish();
    expect(transport.saveDraft).toHaveBeenCalledTimes(1);
    expect(c.getState()).toMatchObject({ publishStatus: "published", saveStatus: "saved" });
    expect((await storage.get(page.id))!.published!.data).toEqual(data("live"));
    // Editing after publishing: back to draft state.
    c.setData(data("after"));
    expect(c.getState().publishStatus).toBe("idle");
    await c.flush();
    expect(c.getState().saveStatus).toBe("saved");
    expect((await storage.get(page.id))!.published!.data).toEqual(data("live"));
  });

  it("reports save errors and retries on flush", async () => {
    const { c, transport } = await setup();
    (transport.saveDraft as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error("offline"));
    c.setData(data("x"));
    await expect(c.flush()).rejects.toThrow("offline");
    expect(c.getState()).toMatchObject({ saveStatus: "error", error: "offline" });
    await c.flush();
    expect(c.getState().saveStatus).toBe("saved");
  });

  it("load errors surface as phase=error", async () => {
    const c = createPersistenceController({ transport: transportFromStorage(memoryStorage()), pageId: "nope" });
    await c.load();
    expect(c.getState().phase).toBe("error");
  });
});
