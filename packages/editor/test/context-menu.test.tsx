import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { Config, Data } from "@puckeditor/core";
import { allowedIn, clipboard, cloneWithNewIds, parseZone, ROOT_ZONE, zoneItems } from "../src/context-menu/actions";
import { ContextMenu, pointAnchor, type ContextMenuEntry } from "../src/context-menu/ContextMenu";

const config = {
  components: {
    Section: { fields: { content: { type: "slot" } }, render: () => null },
    Columns: { fields: { left: { type: "slot", allow: ["Text"] }, right: { type: "slot", disallow: ["Section"] } }, render: () => null },
    Text: { fields: {}, render: () => null },
  },
} as unknown as Config;

const data: Data = {
  root: { props: {} },
  content: [
    { type: "Section", props: { id: "s1", content: [{ type: "Text", props: { id: "t1" } }, { type: "Columns", props: { id: "c1", left: [], right: [] } }] } },
  ],
};
const byId = (id: string) => {
  const walk = (items: Data["content"]): Data["content"][number] | undefined => {
    for (const it of items) {
      if (it.props.id === id) return it;
      for (const v of Object.values(it.props)) if (Array.isArray(v)) { const hit = walk(v as Data["content"]); if (hit) return hit; }
    }
    return undefined;
  };
  return walk(data.content);
};

describe("context menu actions", () => {
  it("parses zone compounds", () => {
    expect(parseZone("s1:content")).toEqual({ parentId: "s1", slot: "content" });
    expect(parseZone(ROOT_ZONE)).toEqual({ parentId: "root", slot: "default-zone" });
  });
  it("lists zone items", () => {
    expect(zoneItems(data, ROOT_ZONE, byId)).toHaveLength(1);
    expect(zoneItems(data, "s1:content", byId).map((i) => i.props.id)).toEqual(["t1", "c1"]);
    expect(zoneItems(data, "c1:left", byId)).toEqual([]);
  });
  it("honours slot allow/disallow", () => {
    expect(allowedIn(config, ROOT_ZONE, byId)).toEqual(["Section", "Columns", "Text"]);
    expect(allowedIn(config, "c1:left", byId)).toEqual(["Text"]);
    expect(allowedIn(config, "c1:right", byId)).toEqual(["Columns", "Text"]);
    expect(allowedIn(config, "s1:content", byId)).toEqual(["Section", "Columns", "Text"]);
  });
  it("clones with fresh ids for the block and nested slot children", () => {
    const src = data.content[0]!;
    const copy = cloneWithNewIds(src);
    expect(copy.props.id).not.toBe("s1");
    const kids = copy.props.content as Data["content"];
    expect(kids.map((k) => k.props.id)).not.toContain("t1");
    expect(new Set([copy.props.id, ...kids.map((k) => k.props.id)]).size).toBe(3);
    // The source is untouched.
    expect((src.props.content as Data["content"])[0]!.props.id).toBe("t1");
    expect(cloneWithNewIds(src, "keep").props.id).toBe("keep");
  });
  it("keeps a detached copy in the session clipboard", () => {
    const item = { type: "Text", props: { id: "t9", text: "a" } };
    clipboard.set(item);
    item.props.text = "changed";
    expect(clipboard.get()).toEqual({ type: "Text", props: { id: "t9", text: "a" } });
  });
});

describe("ContextMenu", () => {
  function setup(extra: ContextMenuEntry[] = []) {
    const container = document.createElement("div");
    container.className = "pagekit__root pagekit__portal-root";
    document.body.append(container);
    const onClose = vi.fn();
    const dup = vi.fn();
    const items: ContextMenuEntry[] = [
      { id: "duplicate", label: "Duplicate", onSelect: dup },
      "separator",
      { id: "move-up", label: "Move up", onSelect: vi.fn(), disabled: true },
      { id: "move-down", label: "Move down", onSelect: vi.fn() },
      { id: "delete", label: "Delete", onSelect: vi.fn(), danger: true },
      ...extra,
    ];
    vi.useFakeTimers({ toFake: ["requestAnimationFrame"] });
    render(<ContextMenu open onClose={onClose} at={pointAnchor(10, 10)} container={container} label="Block actions" items={items} />);
    act(() => { vi.advanceTimersToNextFrame(); });
    vi.useRealTimers();
    return { container, onClose, dup };
  }

  it("renders an ARIA menu into the portal container and focuses the first item", () => {
    const { container } = setup();
    const menu = screen.getByRole("menu", { name: "Block actions" });
    expect(container.contains(menu)).toBe(true);
    expect(screen.getAllByRole("menuitem")).toHaveLength(4);
    expect(screen.getByRole("separator")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Duplicate" }));
  });

  it("arrow keys skip disabled items and wrap; Home/End; typeahead", () => {
    setup();
    const focused = () => document.activeElement?.textContent;
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    expect(focused()).toBe("Move down");
    fireEvent.keyDown(document.activeElement!, { key: "End" });
    expect(focused()).toBe("Delete");
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    expect(focused()).toBe("Duplicate");
    fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" });
    expect(focused()).toBe("Delete");
    fireEvent.keyDown(document.activeElement!, { key: "m" });
    expect(focused()).toBe("Move down");
    fireEvent.keyDown(document.activeElement!, { key: "Home" });
    expect(focused()).toBe("Duplicate");
  });

  it("selecting runs the action and closes; disabled items do nothing; Escape closes", () => {
    const { onClose, dup } = setup();
    fireEvent.click(screen.getByRole("menuitem", { name: "Move up" }));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("menuitem", { name: "Duplicate" }));
    expect(dup).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledOnce();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe("selectorFor (context menu parent lookup)", () => {
  it("does not crash when a top-level block's parent has no selector", async () => {
    const { selectorFor } = await import("../src/context-menu/CanvasContextMenu");
    const puck = {
      getSelectorForId: (id: string) => {
        if (id === "s1") return { index: 0, zone: ROOT_ZONE };
        // Puck reads `contentIds` of an undefined zone index here.
        throw new TypeError("Cannot read properties of undefined (reading 'contentIds')");
      },
    } as unknown as Parameters<typeof selectorFor>[0];
    expect(() => selectorFor(puck, "page-root")).not.toThrow();
    expect(selectorFor(puck, "page-root")).toBeUndefined();
    expect(selectorFor(puck, "root")).toBeUndefined();
    expect(selectorFor(puck, undefined)).toBeUndefined();
    expect(selectorFor(puck, "s1")).toEqual({ index: 0, zone: ROOT_ZONE });
  });
});
