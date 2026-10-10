import type React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { withErrorBoundaries } from "../src/boundary";

describe("block error boundaries", () => {
  it("a throwing block renders an inline alert and reports; others render", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const onError = vi.fn();
    const cfg = withErrorBoundaries({ components: {
      Bad: { render: () => { throw new Error("boom"); } },
      Good: { render: ({ text }: { text: string }) => <p>{text}</p> },
    } } as never, onError);
    const Bad = (cfg.components as Record<string, { render: (p: Record<string, unknown>) => React.ReactElement }>).Bad!.render;
    const Good = (cfg.components as Record<string, { render: (p: Record<string, unknown>) => React.ReactElement }>).Good!.render;
    render(<div><Bad /><Good text="still here" /></div>);
    expect(screen.getByRole("alert").textContent).toContain("Bad failed to render: boom");
    expect(screen.getByText("still here")).toBeTruthy();
    expect(onError).toHaveBeenCalledWith("Bad", expect.any(Error));
  });
});
