import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { render, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Box, Section } from "../src/layout";
import { MotionRuntime } from "../src/MotionRuntime";

const r = (c: { render: (p: never) => unknown }, p: object) => renderToStaticMarkup(c.render({ puck: { isEditing: false }, ...p } as never) as never);
const Slot = () => null;

describe("motion runtime (#27)", () => {
  it("Section/Box render animation attributes on the server; nothing when unset", () => {
    const html = r(Section, { ...Section.defaultProps, content: Slot, animation: { preset: "fade-up", trigger: "load", delay: 200 } });
    expect(html).toContain('data-pk-anim="fade-up"');
    expect(html).toContain('data-pk-trigger="load"');
    expect(html).toContain("--pk-anim-delay:200ms");
    // No inline opacity/transform: content is visible without CSS support or JS.
    expect(html).not.toMatch(/opacity|transform/);
    expect(r(Section, { ...Section.defaultProps, content: Slot })).not.toContain("data-pk-anim");
    expect(r(Box, { ...Box.defaultProps, content: Slot, animation: { preset: "none", hover: "lift" } })).toContain('data-pk-hover="lift"');
  });

  it("CSS moves things only under prefers-reduced-motion: no-preference, timelines only under @supports", () => {
    const css = readFileSync(path.join(__dirname, "../src/motion.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const open = css.indexOf("@media (prefers-reduced-motion: no-preference)");
    expect(open).toBeGreaterThan(0);
    // Every animation-name / translate / scale / rotate declaration comes after the reduced-motion guard.
    for (const m of css.matchAll(/(animation-name|animation:|\btranslate:|\bscale:|\brotate:)/g)) {
      const before = css.slice(0, m.index);
      if (before.lastIndexOf("@keyframes") > before.lastIndexOf("}\n\n")) continue; // inside a keyframes block
      expect(m.index!).toBeGreaterThan(open);
    }
    expect(css).toMatch(/@supports \(animation-timeline: view\(\)\)/);
    expect(css).toMatch(/@keyframes pk-fade-up \{ from \{[^}]*\} \}/); // from-only: end state = element's own style
  });

  it("MotionRuntime renders a hidden marker (no hydration mismatch) and loads nothing without animated elements", async () => {
    expect(renderToStaticMarkup(<MotionRuntime />)).toBe('<span hidden="" data-pk-motion-runtime=""></span>');
    const spy = vi.fn();
    window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as never;
    (window as unknown as { CSS: unknown }).CSS = { supports: (q: string) => { spy(q); return false; } };
    render(<MotionRuntime />);
    await waitFor(() => expect(spy).toHaveBeenCalledWith("animation-timeline: view()"));
    expect(document.querySelector("[data-pk-pending]")).toBeNull();
  });
});
