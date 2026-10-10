import { act, renderHook, waitFor } from "@testing-library/react";
import { DEFAULT_THEME, THEME_PRESETS } from "@pagekitjs/core";
import { memoryTransport } from "@pagekitjs/persistence";
import { describe, expect, it } from "vitest";
import { useSiteThemeState } from "../src/theme/state";

describe("site theme state", () => {
  it("loads, debounces + serialises saves with revisions, and reports conflicts", async () => {
    const transport = memoryTransport();
    await transport.saveTheme!(THEME_PRESETS.ocean!, 0);
    const { result } = renderHook(() => useSiteThemeState({ transport, debounceMs: 10 }));
    await waitFor(() => expect(result.current.status).toBe("idle"));
    expect(result.current.theme.name).toBe("Ocean");
    act(() => result.current.setTheme((t) => ({ ...t, spacing: { unit: 6 } })));
    act(() => result.current.setTheme((t) => ({ ...t, spacing: { unit: 5 } })));
    await waitFor(() => expect(result.current.status).toBe("saved"));
    expect((await transport.getTheme!())).toMatchObject({ revision: 2, theme: { spacing: { unit: 5 } } });
    await transport.saveTheme!(DEFAULT_THEME, 2); // someone else
    act(() => result.current.setTheme(THEME_PRESETS.mono!));
    await waitFor(() => expect(result.current.status).toBe("conflict"));
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.theme.name).toBe("Default"));
  });
  it("without theme methods it edits locally", () => {
    const { result } = renderHook(() => useSiteThemeState({ initial: THEME_PRESETS.forest }));
    expect(result.current).toMatchObject({ status: "local", persistent: false });
    expect(result.current.theme.name).toBe("Forest");
  });
});
