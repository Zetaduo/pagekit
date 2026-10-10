import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Heading } from "../src/Heading";

describe("Heading", () => {
  it("renders with default props", () => {
    const Render = Heading.render as (p: Record<string, unknown>) => React.ReactElement;
    const html = renderToStaticMarkup(<Render {...Heading.defaultProps} id="x" puck={{}} />);
    expect(html).toContain("<h2");
    expect(html).toContain("Heading");
  });
});
