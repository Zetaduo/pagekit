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
