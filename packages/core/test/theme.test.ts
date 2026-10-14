import { describe, expect, it } from "vitest";
import { CONTRAST_PAIRS, contrastRatio, DEFAULT_THEME, parseTheme, THEME_PRESETS, themeJsonSchema, themeToCss, themeToJson, themeToTailwind, themeVars } from "../src";

describe("theme model", () => {
  it("every preset validates and its text pairs meet WCAG AA in both modes", () => {
    for (const [key, t] of Object.entries(THEME_PRESETS)) {
      expect(parseTheme(t), key).toEqual(t);
      for (const mode of ["light", "dark"] as const) for (const [fg, bg] of CONTRAST_PAIRS) {
        expect(contrastRatio(t.colors[mode][fg], t.colors[mode][bg]), `${key} ${mode} ${fg}/${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
  it("JSON export re-imports identically; invalid documents list every issue", () => {
    const json = themeToJson(THEME_PRESETS.ocean!);
    expect(parseTheme(json)).toEqual(THEME_PRESETS.ocean);
    expect(() => parseTheme("{nope")).toThrow("not valid JSON");
    const bad = { ...DEFAULT_THEME, colors: { ...DEFAULT_THEME.colors, light: { ...DEFAULT_THEME.colors.light, primary: "red" } }, breakpoints: { sm: 900, md: 768, lg: 1024 } };
    expect(() => parseTheme(bad)).toThrow(/colors\.light\.primary: expected #rrggbb[\s\S]*breakpoints: breakpoints must increase/);
    expect(() => parseTheme({ ...DEFAULT_THEME, typography: { ...DEFAULT_THEME.typography, sans: "x;}body{color:red" } })).toThrow(/typography\.sans/);
    expect((themeJsonSchema as { properties: object }).properties).toHaveProperty("colors");
  });
  it("maps 1:1 to --pagekit-* variables and CSS blocks", () => {
    const v = themeVars(DEFAULT_THEME, "dark");
    expect(v["--pagekit-color-bg"]).toBe(DEFAULT_THEME.colors.dark.bg);
    expect(v["--pagekit-space-4"]).toBe("1rem");
    expect(v["--pagekit-font-heading"]).toBe("var(--pagekit-font-sans)");
    expect(themeVars({ ...DEFAULT_THEME, spacing: { unit: 8 } })["--pagekit-space-2"]).toBe("1rem");
    const css = themeToCss(DEFAULT_THEME);
    expect(css).toContain(".pagekit__root {\n  --pagekit-color-primary: #3e5ed8;");
    expect(css).toContain('.pagekit__root[data-theme="dark"] {\n  --pagekit-color-primary: #7f97f5;');
    expect(themeToTailwind(DEFAULT_THEME)).toContain("--breakpoint-pk-md: 768px;");
  });
});

describe("motion tokens (#28)", () => {
  it("defaults for older documents, emitted as --pagekit-duration-* / --pagekit-ease-*, validated", async () => {
    const { parseTheme, themeVars, DEFAULT_THEME } = await import("../src/theme");
    const { motion: _m, ...old } = DEFAULT_THEME;
    const t = parseTheme(old);
    expect(t.motion.durations.slow).toBe(600);
    const v = themeVars({ ...t, motion: { ...t.motion, durations: { fast: 100, base: 250, slow: 900 } } });
    expect(v["--pagekit-duration-slow"]).toBe("900ms");
    expect(v["--pagekit-ease-out"]).toBe("cubic-bezier(0.16, 1, 0.3, 1)");
    expect(() => parseTheme({ ...t, motion: { ...t.motion, easings: { ...t.motion.easings, out: "red;}" } } })).toThrow(/cubic-bezier/);
  });
});
