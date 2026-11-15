import { describe, expect, it, vi } from "vitest";
import {
  PREVIEW_CHANNEL,
  PREVIEW_PROTOCOL,
  createPreviewBridge,
  parsePreviewMessage,
  postPreviewMessage,
  previewOriginOf,
  resolvePreviewTarget,
  samePreviewOrigin,
  subscribePreview,
  type PreviewFrameMessage,
  type PreviewFramePage,
  type PreviewHostWindow,
  type PreviewMessageTarget,
} from "../src/preview";

const page: PreviewFramePage = { data: { root: { props: { title: "Draft" } }, content: [{ type: "Hero", props: { id: "h" } }] } };
const ready: PreviewFrameMessage = { channel: PREVIEW_CHANNEL, protocol: PREVIEW_PROTOCOL, type: "ready" };
const hello: PreviewFrameMessage = { channel: PREVIEW_CHANNEL, protocol: PREVIEW_PROTOCOL, type: "hello" };
const update: PreviewFrameMessage = { channel: PREVIEW_CHANNEL, protocol: PREVIEW_PROTOCOL, type: "update", page };

function hostWindow() {
  const parent = { postMessage: vi.fn() };
  const listeners = new Set<(event: MessageEvent) => void>();
  const target: PreviewHostWindow = {
    parent,
    self: {},
    addEventListener: (_type, listener) => { listeners.add(listener); },
    removeEventListener: (_type, listener) => { listeners.delete(listener); },
  };
  const emit = (event: { data: unknown; origin: string; source: unknown }) => {
    for (const listener of listeners) listener(event as MessageEvent);
  };
  return { parent, target, emit };
}

describe("preview origins", () => {
  it("accepts absolute http(s) URLs and rejects wildcards, null, and non-http schemes", () => {
    expect(previewOriginOf("https://site.example/preview?token=1")).toBe("https://site.example");
    expect(previewOriginOf("http://localhost:3000/preview")).toBe("http://localhost:3000");
    expect(previewOriginOf("https://Site.Example/Path")).toBe("https://site.example");
    for (const bad of ["*", "null", "", "javascript:alert(1)", "/preview", "https://user:pass@site.example/p", "ftp://site.example", " https://site.example"]) {
      expect(previewOriginOf(bad), bad).toBeNull();
    }
  });

  it("matches origins exactly, including scheme and port, not by substring", () => {
    expect(samePreviewOrigin("https://site.example/a", "https://site.example")).toBe(true);
    expect(samePreviewOrigin("https://site.example", "http://site.example")).toBe(false);
    expect(samePreviewOrigin("http://localhost:3000", "http://localhost:3001")).toBe(false);
    expect(samePreviewOrigin("https://evil.example", "https://evil.example.attacker")).toBe(false);
    expect(samePreviewOrigin("https://preview.site.example", "https://site.example")).toBe(false);
    expect(resolvePreviewTarget("https://site.example/preview")).toEqual({ src: "https://site.example/preview", origin: "https://site.example" });
    expect(resolvePreviewTarget("https://site.example/preview", "https://site.example/editor")).toEqual({
      src: "https://site.example/preview",
      origin: "https://site.example",
    });
    expect(resolvePreviewTarget("https://site.example/preview", "https://evil.example")).toBeNull();
    expect(resolvePreviewTarget("javascript:alert(1)")).toBeNull();
    expect(resolvePreviewTarget("/preview")).toBeNull();
  });
});

describe("preview messages", () => {
  it("parses hello, ready and update, and drops everything else", () => {
    expect(parsePreviewMessage(hello)).toEqual(hello);
    expect(parsePreviewMessage(ready)).toEqual(ready);
    expect(parsePreviewMessage(update)?.type).toBe("update");
    const dropped = [
      null,
      "ready",
      [],
      { channel: "other", protocol: 1, type: "ready" },
      { channel: PREVIEW_CHANNEL, protocol: 2, type: "ready" },
      { channel: PREVIEW_CHANNEL, protocol: "1", type: "ready" },
      { channel: PREVIEW_CHANNEL, protocol: 1, type: "nope" },
      { channel: PREVIEW_CHANNEL, protocol: 1, type: "update" },
      { channel: PREVIEW_CHANNEL, protocol: 1, type: "update", page: { data: { content: [] } } },
      { channel: PREVIEW_CHANNEL, protocol: 1, type: "update", page: { data: { root: {}, content: "x" } } },
    ];
    for (const value of dropped) expect(parsePreviewMessage(value)).toBeNull();
  });

  it("postPreviewMessage refuses to use *", () => {
    const target: PreviewMessageTarget = { postMessage: vi.fn() };
    expect(postPreviewMessage(target, "*", hello)).toBe(false);
    expect(postPreviewMessage(target, "null", hello)).toBe(false);
    expect(postPreviewMessage(target, "javascript:alert(1)", update)).toBe(false);
    expect(postPreviewMessage(target, "https://site.example/preview", hello)).toBe(true);
    expect(target.postMessage).toHaveBeenCalledTimes(1);
    expect(target.postMessage).toHaveBeenCalledWith(hello, "https://site.example");
  });
});

describe("createPreviewBridge", () => {
  it("sends the page only after ready from the frame window, and only to that origin", () => {
    const frame = { postMessage: vi.fn() };
    let current: PreviewFramePage = page;
    const bridge = createPreviewBridge({
      origin: "https://site.example",
      frame: () => frame,
      getPage: () => current,
    });
    bridge.push();
    bridge.hello();
    expect(frame.postMessage).toHaveBeenCalledTimes(1);
    expect(frame.postMessage).toHaveBeenCalledWith(hello, "https://site.example");

    bridge.onMessage({ data: ready, origin: "https://evil.example", source: frame });
    bridge.onMessage({ data: ready, origin: "https://site.example", source: {} });
    bridge.onMessage({ data: { channel: PREVIEW_CHANNEL, protocol: 1, type: "update", page }, origin: "https://site.example", source: frame });
    expect(frame.postMessage).toHaveBeenCalledTimes(1);

    bridge.onMessage({ data: ready, origin: "https://site.example", source: frame });
    expect(frame.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({ type: "update", page }), "https://site.example");

    current = { data: { root: { props: {} }, content: [] } };
    bridge.push();
    expect(frame.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({ type: "update", page: current }), "https://site.example");
    for (const call of frame.postMessage.mock.calls) expect(call[1]).toBe("https://site.example");

    bridge.dispose();
    bridge.push();
    bridge.onMessage({ data: ready, origin: "https://site.example", source: frame });
    expect(frame.postMessage).toHaveBeenCalledTimes(3);
  });

  it("requires a new ready after reset, so a navigated frame does not keep receiving the draft", () => {
    const frame = { postMessage: vi.fn() };
    const bridge = createPreviewBridge({ origin: "https://site.example", frame: () => frame, getPage: () => page });
    bridge.onMessage({ data: ready, origin: "https://site.example", source: frame });
    const sent = frame.postMessage.mock.calls.length;
    expect(sent).toBeGreaterThan(0);
    bridge.reset();
    bridge.push();
    bridge.hello();
    expect(frame.postMessage).toHaveBeenCalledTimes(sent + 1);
    expect(frame.postMessage).toHaveBeenLastCalledWith(hello, "https://site.example");
    bridge.onMessage({ data: ready, origin: "https://site.example", source: frame });
    expect(frame.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({ type: "update" }), "https://site.example");
  });

  it("does not post when the origin is rejected", () => {
    const frame = { postMessage: vi.fn() };
    const bridge = createPreviewBridge({ origin: "*", frame: () => frame, getPage: () => page });
    bridge.hello();
    bridge.onMessage({ data: ready, origin: "*", source: frame });
    bridge.push();
    expect(frame.postMessage).not.toHaveBeenCalled();
  });
});

describe("subscribePreview", () => {
  it("announces ready to the editor origin and applies updates only from parent", () => {
    const { parent, target, emit } = hostWindow();
    const onPage = vi.fn();
    const stop = subscribePreview({ origin: "https://admin.example", onPage, target });
    expect(parent.postMessage).toHaveBeenCalledTimes(1);
    expect(parent.postMessage).toHaveBeenCalledWith(ready, "https://admin.example");

    emit({ data: update, origin: "https://evil.example", source: parent });
    emit({ data: update, origin: "https://admin.example", source: {} });
    emit({ data: { ...update, page: { data: {} } }, origin: "https://admin.example", source: parent });
    expect(onPage).not.toHaveBeenCalled();

    emit({ data: update, origin: "https://admin.example", source: parent });
    expect(onPage).toHaveBeenCalledTimes(1);
    expect(onPage).toHaveBeenCalledWith(update.page);

    emit({ data: hello, origin: "https://admin.example", source: parent });
    expect(parent.postMessage).toHaveBeenCalledTimes(2);
    expect(parent.postMessage).toHaveBeenLastCalledWith(ready, "https://admin.example");

    stop();
    emit({ data: update, origin: "https://admin.example", source: parent });
    expect(onPage).toHaveBeenCalledTimes(1);
  });

  it("does nothing when the page is not framed or the origin is *", () => {
    const parent = { postMessage: vi.fn() };
    const bare: PreviewHostWindow = {
      parent,
      self: parent,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };
    expect(subscribePreview({ origin: "https://admin.example", onPage: vi.fn(), target: bare })).toEqual(expect.any(Function));
    expect(parent.postMessage).not.toHaveBeenCalled();
    expect(bare.addEventListener).not.toHaveBeenCalled();

    const { parent: framed, target } = hostWindow();
    subscribePreview({ origin: "*", onPage: vi.fn(), target });
    expect(framed.postMessage).not.toHaveBeenCalled();
  });
});
