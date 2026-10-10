import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createPagekit, defineComponent } from "@pagekit/core";
import { PageRender } from "../src";

describe("PageRender", () => {
  it("wraps output in .pagekit__root", () => {
    const kit = createPagekit({
      components: [defineComponent<{ text: string }>({ name: "Heading", fields: { text: { type: "text" } }, render: ({ text }) => <h2>{text}</h2> })],
    });
    const html = renderToStaticMarkup(
      <PageRender kit={kit} data={{ root: { props: {} }, content: [{ type: "Heading", props: { id: "h1", text: "Hi" } }] }} />,
    );
    expect(html).toContain('class="pagekit__root"');
    expect(html).toContain("<h2>Hi</h2>");
  });
});
