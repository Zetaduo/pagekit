import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { PagekitPortalProvider } from "../src/portal";

describe("PagekitPortalProvider", () => {
  it("appends a scoped portal root to the body", () => {
    const { unmount } = render(<PagekitPortalProvider><span /></PagekitPortalProvider>);
    const el = document.querySelector(".pagekit__portal-root");
    expect(el?.classList.contains("pagekit__root")).toBe(true);
    unmount();
    expect(document.querySelector(".pagekit__portal-root")).toBeNull();
  });
});
