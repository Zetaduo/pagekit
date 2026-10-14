import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { createUiStore, UI_STATE_VERSION, UiStateProvider, uiStorageKey, useUiState, type UiStorage } from "../src/ui-state";

function memStorage(seed: Record<string, string> = {}): UiStorage & { data: Record<string, string> } {
  const data = { ...seed };
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v), removeItem: (k) => void delete data[k] };
}

describe("createUiStore (#19)", () => {
  it("persists namespaced, versioned JSON and reads it back", () => {
    const storage = memStorage();
    const a = createUiStore({ id: "a", storage });
    a.set("left.open", false);
    expect(JSON.parse(storage.data[uiStorageKey("a")]!)).toEqual({ v: UI_STATE_VERSION, s: { "left.open": false } });
    expect(createUiStore({ id: "a", storage }).get("left.open", true)).toBe(false);
    // Another editor id doesn't share state.
    expect(createUiStore({ id: "b", storage }).get("left.open", true)).toBe(true);
  });

  it("ignores corrupt JSON, other versions and values of the wrong shape", () => {
    expect(createUiStore({ storage: memStorage({ "pagekit:ui:default": "{nope" }) }).get("x", 1)).toBe(1);
    expect(createUiStore({ storage: memStorage({ "pagekit:ui:default": JSON.stringify({ v: 0, s: { x: 5 } }) }) }).get("x", 1)).toBe(1);
    const s = createUiStore({ storage: memStorage({ "pagekit:ui:default": JSON.stringify({ v: UI_STATE_VERSION, s: { x: "5", m: [1] } }) }) });
    expect(s.get("x", 1)).toBe(1);
    expect(s.get("m", {})).toEqual({});
  });

  it("storage: null keeps state in memory only; reset clears; onChange fires; storage errors are swallowed", () => {
    const onChange = vi.fn();
    const s = createUiStore({ storage: null, onChange, initial: { tab: "insert" } });
    s.set("tab", "layers");
    expect(s.get("tab", "")).toBe("layers");
    expect(onChange).toHaveBeenLastCalledWith({ tab: "layers" });
    s.reset();
    expect(s.get("tab", "")).toBe("insert");
    const broken = createUiStore({ storage: { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("quota"); } } });
    expect(() => broken.set("a", 1)).not.toThrow();
    expect(broken.get("a", 0)).toBe(1);
  });

  it("useUiState re-renders on change and stays in sync across components", () => {
    const store = createUiStore({ storage: null });
    function A() {
      const [open, setOpen] = useUiState("open", true);
      return <button onClick={() => setOpen((o) => !o)}>{String(open)}</button>;
    }
    function B() {
      const [open] = useUiState("open", true);
      return <span data-testid="b">{String(open)}</span>;
    }
    render(<UiStateProvider store={store}><A /><B /></UiStateProvider>);
    act(() => screen.getByRole("button").click());
    expect(screen.getByRole("button").textContent).toBe("false");
    expect(screen.getByTestId("b").textContent).toBe("false");
  });
});
