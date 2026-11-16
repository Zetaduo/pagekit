import { describe, expect, it } from "vitest";
import { liveEditorOrigin } from "../lib/editor-origin";

describe("liveEditorOrigin", () => {
  it("uses the configured editor origin and rejects a different query", () => {
    expect(liveEditorOrigin(undefined, "http://127.0.0.1:4320")).toBe("http://127.0.0.1:4320");
    expect(liveEditorOrigin("http://127.0.0.1:4320/pages/1", "http://127.0.0.1:4320")).toBe("http://127.0.0.1:4320");
    expect(liveEditorOrigin("https://evil.example", "http://127.0.0.1:4320")).toBeNull();
    expect(liveEditorOrigin("http://127.0.0.1:4320", undefined)).toBeNull();
    expect(liveEditorOrigin(undefined, "javascript:alert(1)")).toBeNull();
  });
});
