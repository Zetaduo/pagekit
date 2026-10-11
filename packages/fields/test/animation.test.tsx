import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { parseStandard } from "@pagekitjs/core";
import { AnimationInput, animationField, MOTION_REPLAY_EVENT } from "../src";

const ctx = { portalContainer: null };
const field = { type: "animation", label: "Motion", stagger: true, parallax: true };

describe("animation field (#27)", () => {
  it("picks a preset, then shows trigger, timing and easing; edits are merged", async () => {
    const onChange = vi.fn();
    const { rerender } = render(<AnimationInput field={field} name="anim" value={null} onChange={onChange} ctx={ctx} />);
    fireEvent.change(await screen.findByLabelText("Motion: effect"), { target: { value: "fade-up" } });
    expect(onChange).toHaveBeenLastCalledWith({ preset: "fade-up" });
    expect(screen.queryByLabelText("Motion: trigger")).toBeNull();
    rerender(<AnimationInput field={field} name="anim" value={{ preset: "fade-up" }} onChange={onChange} ctx={ctx} />);
    fireEvent.click(screen.getByRole("radio", { name: "Load" }));
    expect(onChange).toHaveBeenLastCalledWith({ preset: "fade-up", trigger: "load" });
    fireEvent.change(screen.getByLabelText("Motion: duration"), { target: { value: "900" } });
    expect(onChange).toHaveBeenLastCalledWith({ preset: "fade-up", duration: 900 });
    fireEvent.change(screen.getByLabelText("Motion: stagger"), { target: { value: "5000" } });
    expect(onChange).toHaveBeenLastCalledWith({ preset: "fade-up", stagger: 1000 });
    fireEvent.change(screen.getByLabelText("Motion: easing"), { target: { value: "custom" } });
    expect(onChange).toHaveBeenLastCalledWith({ preset: "fade-up", easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
  });

  it("custom easing shows a bezier editor; the replay button dispatches the canvas event", async () => {
    const onChange = vi.fn();
    const seen = vi.fn();
    window.addEventListener(MOTION_REPLAY_EVENT, seen);
    render(<AnimationInput field={field} name="anim" value={{ preset: "zoom-in", easing: "cubic-bezier(0.2, 0, 0, 1)" }} onChange={onChange} ctx={ctx} />);
    const y2 = await screen.findByLabelText("Motion: bezier y2");
    fireEvent.change(y2, { target: { value: "1.4" } });
    fireEvent.blur(y2);
    expect(onChange).toHaveBeenLastCalledWith({ preset: "zoom-in", easing: "cubic-bezier(0.2, 0, 0, 1.4)" });
    fireEvent.click(screen.getByLabelText("Motion: replay"));
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it("hover/tap and spring; parallax slider; value schema", async () => {
    const onChange = vi.fn();
    render(<AnimationInput field={field} name="anim" value={{ preset: "none", hover: "lift" }} onChange={onChange} ctx={ctx} />);
    fireEvent.click(await screen.findByLabelText("Motion: spring"));
    expect(onChange).toHaveBeenLastCalledWith({ preset: "none", hover: "lift", spring: true });
    expect(screen.getByLabelText("Motion: parallax")).toBeTruthy();
    expect(() => parseStandard(animationField.value!, { preset: "fade-up", easing: "cubic-bezier(.2,0,0,1)" })).not.toThrow();
    expect(() => parseStandard(animationField.value!, { preset: "spin" })).toThrow();
    expect(() => parseStandard(animationField.value!, { preset: "fade-up", easing: "red;}" })).toThrow();
  });
});
