import { describe, expect, it } from "vitest";
import { animationAttrs, animationItemAttrs, easingCss, normalizeAnimation, parallaxAttrs, parseBezier } from "../src";

describe("animation values (#27)", () => {
  it("emits data attributes + only non-default CSS variables", () => {
    expect(animationAttrs({ preset: "fade-up" })).toEqual({
      "data-pk-anim": "fade-up", "data-pk-trigger": "in-view", "data-pk-stagger": undefined,
      "data-pk-hover": undefined, "data-pk-tap": undefined, "data-pk-spring": undefined, style: {},
    });
    const a = animationAttrs({ preset: "zoom-in", trigger: "load", duration: 900, delay: 150, easing: "in-out", stagger: 80 }, { stagger: true });
    expect(a["data-pk-trigger"]).toBe("load");
    expect(a["data-pk-stagger"]).toBe("");
    expect(a.style).toEqual({ "--pk-anim-dur": "900ms", "--pk-anim-delay": "150ms", "--pk-anim-ease": "cubic-bezier(0.65, 0, 0.35, 1)", "--pk-anim-stagger": "80ms" });
  });

  it("returns nothing for null / none / garbage (renders the final state)", () => {
    for (const v of [null, undefined, "fade-up", 3, {}, { preset: "none" }]) expect(animationAttrs(v)).toEqual({ style: {} });
  });

  it("sanitises untrusted input: enums, clamps and easing (no CSS injection)", () => {
    const n = normalizeAnimation({ preset: "evil", hover: "lift", duration: 1e9, delay: -5, easing: "red;}body{x", parallax: 7, stagger: "x" })!;
    expect(n).toMatchObject({ preset: "none", hover: "lift", duration: 5000, delay: 0, easing: "out", parallax: 1, stagger: 0 });
    const a = animationAttrs({ preset: "fade-in", easing: "cubic-bezier(9, 2, -3, 1)" });
    expect(a.style["--pk-anim-ease"]).toBe("cubic-bezier(1, 2, 0, 1)");
    expect(easingCss("url(x)")).toBe(easingCss("out"));
    expect(parseBezier("cubic-bezier(.2,0,0,1)")).toEqual([0.2, 0, 0, 1]);
    expect(parseBezier("ease")).toBeNull();
  });

  it("hover/tap/spring without an entrance; spring only with an interaction", () => {
    expect(animationAttrs({ preset: "none", hover: "lift", tap: "press", spring: true })).toMatchObject({ "data-pk-anim": undefined, "data-pk-hover": "lift", "data-pk-tap": "press", "data-pk-spring": "" });
    expect(animationAttrs({ preset: "fade-in", spring: true })["data-pk-spring"]).toBeUndefined();
  });

  it("item and parallax helpers", () => {
    expect(animationItemAttrs(0)).toEqual({ "data-pk-anim-item": "", style: {} });
    expect(animationItemAttrs(3).style).toEqual({ "--pk-anim-i": "3" });
    expect(parallaxAttrs({ preset: "none", parallax: -0.5 })).toEqual({ "data-pk-parallax": "", style: { "--pk-parallax": "-0.5" } });
    expect(parallaxAttrs({ preset: "fade-in" })).toEqual({ style: {} });
  });
});
