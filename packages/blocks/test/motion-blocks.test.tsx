import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { act, render } from "@testing-library/react";
import { Cards, Hero, LogoCloud, Stats, Testimonials, FAQ } from "../src/marketing";
import { Gallery } from "../src/media";
import { CountUp } from "../src/CountUp";

const r = (c: { render: (p: never) => unknown; defaultProps?: object }, p: object = {}) =>
  renderToStaticMarkup(c.render({ puck: { isEditing: false }, id: "x", ...c.defaultProps, ...p } as never) as never);

describe("animated blocks (#28)", () => {
  it("defaults: subtle reveals on band content, staggered items, no inline hidden styles", () => {
    const cards = r(Cards);
    expect(cards).toContain('data-pk-anim="fade-up"');
    expect(cards).toContain('data-pk-stagger=""');
    expect(cards.match(/data-pk-anim-item=""/g)).toHaveLength(4); // intro + 3 cards
    expect(cards).toContain('data-pk-hover="lift"');
    expect(cards).toContain("--pk-anim-i:3");
    // The section itself (background) never animates; nothing is hidden in the HTML.
    expect(cards).toMatch(/^<section data-pk="Cards"[^>]*class="[^"]*"[^>]*>/);
    expect(cards).not.toMatch(/<section[^>]*data-pk-anim/);
    for (const html of [cards, r(Hero), r(Stats), r(Testimonials), r(FAQ), r(Gallery)]) expect(html).not.toMatch(/opacity:|transform:/);
    expect(r(Hero)).toContain('data-pk-trigger="load"');
  });

  it("stored pages without the prop render without animation", () => {
    expect(r(Cards, { animation: undefined })).not.toContain("data-pk-anim");
    expect(r(Stats, { animation: null })).not.toContain("data-pk-anim=");
  });

  it("hero parallax puts a taller media layer behind the copy", () => {
    const html = r(Hero, { layout: "background", image: { src: "/a.jpg", alt: "" }, animation: { preset: "none", parallax: 0.4 } });
    expect(html).toContain('data-pk-parallax=""');
    expect(html).toContain("--pk-parallax:0.4");
    expect(html).toContain("-inset-y-[12%]");
  });

  it("logo marquee duplicates an inert, aria-hidden copy; grid stays the default", () => {
    expect(r(LogoCloud)).not.toContain("data-pk-marquee");
    const html = r(LogoCloud, { layout: "marquee", speed: "fast" });
    expect(html).toContain("--pk-marquee-dur:20s");
    expect(html).toMatch(/<ul[^>]*aria-hidden="true"[^>]*data-pk-marquee-dup=""[^>]*inert=""/);
    expect(html.match(/Acme/g)).toHaveLength(2);
  });

  it("stats render the final number on the server; carousel renders slides + controls", () => {
    const stats = r(Stats);
    expect(stats).toContain('data-pk-countup="">12k+</span>');
    expect(r(Stats, { countUp: false })).not.toContain("data-pk-countup");
    const t = r(Testimonials);
    expect(t).toContain('aria-roledescription="carousel"');
    expect(t).toContain("snap-x");
    expect(t).toContain('aria-label="Next"');
    expect(r(Testimonials, { layout: "grid" })).not.toContain("carousel");
  });
});

describe("CountUp", () => {
  it("keeps the final value when visible, in the editor or under reduced motion; counts when off-screen", async () => {
    let cb: ((e: Array<{ isIntersecting: boolean }>) => void) | undefined;
    (window as unknown as { IntersectionObserver: unknown }).IntersectionObserver = class { constructor(f: typeof cb) { cb = f; } observe() {} disconnect() {} };
    window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as never;
    const rect = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ top: 5000, bottom: 5040 } as DOMRect);
    const { container, unmount } = render(<CountUp value="1,200+" editing={false} duration={10} />);
    expect(container.textContent).toBe("0+");
    let now = 0;
    vi.spyOn(window.performance, "now").mockImplementation(() => now);
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((f) => { frames.push(f); return frames.length; });
    act(() => cb?.([{ isIntersecting: true }]));
    now = 5; act(() => frames.shift()?.(5));
    expect(container.textContent).toMatch(/^[\d,]+\+$/);
    now = 20; act(() => frames.shift()?.(20));
    expect(container.textContent).toBe("1,200+");
    unmount();
    expect(render(<CountUp value="99.9%" editing />).container.textContent).toBe("99.9%");
    rect.mockReturnValue({ top: 10, bottom: 50 } as DOMRect);
    expect(render(<CountUp value="42" editing={false} />).container.textContent).toBe("42");
  });
});
