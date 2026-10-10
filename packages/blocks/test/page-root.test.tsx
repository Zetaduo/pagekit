// @vitest-environment node
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { pageRoot, PagekitRoot, tokenStyle } from "../src/pageRoot";

describe("pageRoot / PagekitRoot", () => {
  it("renders the scope wrapper with the theme", () => {
    const html = renderToStaticMarkup(pageRoot.render({ theme: "dark", children: "x" }));
    expect(html).toMatch(/class="pagekit__root[^"]*"/);
    expect(html).toContain('data-theme="dark"');
  });
  it("applies font pairs and only safe --pagekit-* token overrides", () => {
    const html = renderToStaticMarkup(
      <PagekitRoot fontPair="serif-headings" tokens={[{ token: "--pagekit-color-primary", value: "red" }, { token: "color", value: "blue" }, { token: "--pagekit-x", value: "a;b" }]} />,
    );
    expect(html).toContain("--pagekit-font-heading:var(--pagekit-font-serif)");
    expect(html).toContain("--pagekit-color-primary:red");
    expect(html).not.toContain("blue");
    expect(html).not.toContain("a;b");
    expect(tokenStyle({ "--pagekit-radius-lg": "0" })).toEqual({ "--pagekit-radius-lg": "0" });
  });
});

describe("site theme", () => {
  it("PageRender siteTheme reaches the root preset as variables for the page's mode; page tokens still win", async () => {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { createPagekit, THEME_PRESETS } = await import("@pagekitjs/core");
    const { PageRender } = await import("@pagekitjs/render");
    const { basicBlocks, pageRoot } = await import("../src");
    const kit = createPagekit({ presets: [basicBlocks], root: pageRoot as never, unknownFieldTypes: "ignore" });
    const t = THEME_PRESETS.ocean!;
    const html = (theme: string, tokens: unknown[] = []) => renderToStaticMarkup(<PageRender kit={kit} wrap={false} siteTheme={t} data={{ root: { props: { theme, tokens } }, content: [] } as never} />);
    expect(html("light")).toContain(`--pagekit-color-primary:${t.colors.light.primary}`);
    expect(html("dark")).toContain(`--pagekit-color-primary:${t.colors.dark.primary}`);
    expect(html("light", [{ token: "--pagekit-color-primary", value: "#000000" }])).toContain("--pagekit-color-primary:#000000");
  });
});

describe("single scope on public pages", () => {
  it("PageRender doesn't nest .pagekit__root under a scope-rendering root; kit tokens still apply", async () => {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { createPagekit } = await import("@pagekitjs/core");
    const { PageRender } = await import("@pagekitjs/render");
    const { basicBlocks, pageRoot } = await import("../src");
    const kit = createPagekit({ presets: [basicBlocks], root: pageRoot as never, unknownFieldTypes: "ignore", theme: { tokens: { "--pagekit-color-accent": "#123456" } } });
    const html = renderToStaticMarkup(<PageRender kit={kit} data={{ root: { props: { theme: "dark" } }, content: [] } as never} />);
    expect(html.match(/pagekit__root/g)).toHaveLength(1);
    expect(html).toContain("--pagekit-color-accent:#123456");
    expect(html).toContain('data-theme="dark"');
    const plain = createPagekit({ presets: [basicBlocks], unknownFieldTypes: "ignore" });
    expect(renderToStaticMarkup(<PageRender kit={plain} data={{ root: { props: {} }, content: [] } as never} />).match(/pagekit__root/g)).toHaveLength(1);
  });
});
