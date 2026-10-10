import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { compileManifest, createFieldRegistry, createPagekit, defineComponent, defineField, type PageEnvelope } from "@pagekitjs/core";
import { PageRender, resolvePage } from "../src";

const Heading = defineComponent<{ text: string }>({
  name: "Heading",
  fields: { text: { type: "text" } },
  // Must be idempotent: Puck 0.23 resolveAllData can call resolveData more than once for slot children (Phase 1 finding).
  resolveData: async ({ props }) => ({ props: { ...props, text: props.text.endsWith("!") ? props.text : `${props.text}!` } }),
  render: ({ text }) => <h2>{text}</h2>,
});
const Color = defineComponent<{ c: string }>({ name: "Swatch", fields: { c: { type: "color" } as never }, render: ({ c }) => <i data-c={c} /> });
const color = defineField<string>({ type: "color", render: () => null, serverTransform: (v) => v.toUpperCase() });

const envelope = (data: PageEnvelope["draft"], published?: PageEnvelope["draft"]): PageEnvelope => ({
  id: "p1", schemaVersion: 1, puck: "0.23.0", components: {}, meta: { title: "T", slug: "t" }, draft: data, revision: 1, updatedAt: "",
  ...(published ? { published: { data: published, meta: { title: "T", slug: "t" }, at: "", revision: 1 } } : {}),
});

describe("PageRender + resolvePage", () => {
  const kit = createPagekit({ components: [Heading, Color], fields: [color], theme: { tokens: { "--pagekit-color-primary": "red" } } });
  const draft = { root: { props: {} }, content: [{ type: "Heading", props: { id: "h1", text: "Draft" } }, { type: "Swatch", props: { id: "s", c: "#abc" } }] };
  const pub = { root: { props: {} }, content: [{ type: "Heading", props: { id: "h1", text: "Live" } }] };

  it("wraps output in .pagekit__root with theme tokens", () => {
    const html = renderToStaticMarkup(<PageRender kit={kit} data={draft} />);
    expect(html).toContain('class="pagekit__root"');
    expect(html).toContain("--pagekit-color-primary:red");
    expect(html).toContain("<h2>Draft</h2>");
    expect(renderToStaticMarkup(<PageRender kit={kit} data={draft} wrap={false} />)).not.toContain("pagekit__root");
  });

  it("resolves data with the render config and applies server transforms", async () => {
    const data = await resolvePage(draft, kit);
    const html = renderToStaticMarkup(<PageRender kit={kit} data={data} />);
    expect(html).toContain("<h2>Draft!</h2>");
    expect(html).toContain('data-c="#ABC"');
  });

  it("prefers the published snapshot of an envelope", async () => {
    expect(JSON.stringify(await resolvePage(envelope(draft, pub), kit))).toContain("Live!");
    expect(JSON.stringify(await resolvePage(envelope(draft, pub), kit, { published: false }))).toContain("Draft!");
    await expect(resolvePage(envelope(draft), kit, { published: true })).rejects.toThrow(/no published/);
  });

  it("renders a YAML-manifest component with slots through <Render>", async () => {
    const Box = ({ items: Items }: { items: (p: object) => React.ReactNode }) => <div className="box"><Items /></div>;
    const BoxC = compileManifest({ name: "Box", fields: { items: { type: "slot" } } }, Box, {}, { fields: createFieldRegistry() });
    const k = createPagekit({ components: [Heading, BoxC] });
    const data = { root: { props: {} }, content: [{ type: "Box", props: { id: "b", items: [{ type: "Heading", props: { id: "h", text: "Nested" } }] } }] };
    const html = renderToStaticMarkup(<PageRender kit={k} data={await resolvePage(data, k)} />);
    expect(html).toContain('class="box"');
    expect(html).toContain("<h2>Nested!</h2>");
  });
});
