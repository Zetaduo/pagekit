import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { pageRoot } from "../src/pageRoot";

describe("pageRoot", () => {
  it("renders the scope wrapper with the theme", () => {
    const html = renderToStaticMarkup(pageRoot.render({ theme: "dark", children: "x" }));
    expect(html).toMatch(/class="pagekit__root[^"]*"/);
    expect(html).toContain('data-theme="dark"');
  });
});
