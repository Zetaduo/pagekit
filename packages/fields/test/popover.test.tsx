import { act, fireEvent, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { Popover } from "../src/ui";

function Harness({ onClose = () => {}, withContainer = true }: { onClose?: () => void; withContainer?: boolean }) {
  const anchor = useRef<HTMLButtonElement>(null);
  const container = withContainer ? document.body.appendChild(Object.assign(document.createElement("div"), { className: "pagekit__portal-root" })) : null;
  return (
    <>
      <button ref={anchor}>trigger</button>
      <Popover open onClose={onClose} anchor={anchor} container={container} label="Test picker" width={200}>
        <p>content</p>
      </Popover>
    </>
  );
}

describe("Popover (#24)", () => {
  it("renders into the scoped portal with floating-ui fixed positioning and a capped height", async () => {
    render(<Harness />);
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    // Hidden until floating-ui has measured once, then visible at its computed position.
    const dlg = await screen.findByRole("dialog", { name: "Test picker" });
    expect(dlg.closest(".pagekit__portal-root")).not.toBeNull();
    expect(dlg.style.position).toBe("fixed");
    expect(dlg.style.width).toBe("200px");
    expect(dlg.style.overflowY).toBe("auto");
    expect(dlg.getAttribute("data-placement")).toMatch(/^(bottom|top)/);
    expect(dlg.style.maxHeight).toMatch(/px$/);
  });

  it("keeps Escape-to-close and focus return", () => {
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
    expect(document.activeElement?.textContent).toBe("trigger");
  });

  it("renders inline (still scoped) without a container", () => {
    render(<Harness withContainer={false} />);
    const dlg = screen.getByRole("dialog", { name: "Test picker" });
    expect(dlg.style.position).toBe("absolute");
  });
});
