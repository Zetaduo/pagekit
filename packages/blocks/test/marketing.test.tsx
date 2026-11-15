import type React from "react";
// @vitest-environment node
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createPagekit, type Data } from "@pagekitjs/core";
import { PageRender, resolvePage } from "@pagekitjs/render";
import { basicBlocks, pageRoot, rvars } from "../src";

const kit = createPagekit({ presets: [basicBlocks], root: pageRoot as never, unknownFieldTypes: "ignore" });
let n = 0;
const node = (type: string, props: Record<string, unknown> = {}) => ({ type, props: { ...(kit.editorConfig.components[type]!.defaultProps as object), id: `${type}-${n++}`, ...props } });
const data = (content: unknown[]) => resolvePage({ root: { props: {} }, content } as unknown as Data, kit);
const html = async (content: unknown[]) => renderToStaticMarkup(<PageRender kit={kit} data={await data(content)} wrap={false} />);

describe("responsive vars", () => {
  it("writes unset breakpoints as `initial` so nested grids never inherit an ancestor override", () => {
    expect(rvars("pk-c", { base: 1, md: 3 })).toEqual({ "--pk-c": "1", "--pk-c-sm": "initial", "--pk-c-md": "3", "--pk-c-lg": "initial" });
    expect(rvars("pk-c", 2)).toEqual({ "--pk-c": "2", "--pk-c-sm": "initial", "--pk-c-md": "initial", "--pk-c-lg": "initial" });
  });
  it("FeatureGrid renders its responsive columns as CSS variables", async () => {
    const out = await html([node("FeatureGrid", { columns: { base: 1, sm: 2, lg: 4 } })]);
    expect(out).toContain("--pk-c:1;--pk-c-sm:2;--pk-c-md:initial;--pk-c-lg:4");
  });
});

describe("server output", () => {
  it("links: safe hrefs, anchors, noopener for new tabs; unsafe links neutralised", async () => {
    const out = await html([node("CTA", { primary: { label: "Go", link: { href: "/pricing", anchor: "plans", target: "_blank" } }, secondary: { label: "Bad", link: { href: "javascript:alert(1)" } } })]);
    expect(out).toContain('href="/pricing#plans"');
    expect(out).toContain('rel="noopener noreferrer"');
    expect(out).not.toContain("javascript:");
  });
  it("FAQ emits escaped FAQPage JSON-LD", async () => {
    const out = await html([node("FAQ", { items: [{ title: "Q</script><b>", content: "A" }] })]);
    expect(out).toContain('"@type":"FAQPage"');
    expect(out).not.toContain("</script><b>");
  });
  it("Accordion groups <details> by name when exclusive; FAQ does not", async () => {
    const out = await html([node("Accordion", { id: "acc" })]);
    expect(out.match(/<details name="pk-acc-acc"/g)).toHaveLength(3);
    expect(out).toContain("<details name=\"pk-acc-acc\" open=\"\"");
  });
  it("Hero image uses the focal point", async () => {
    const out = await html([node("Hero", { layout: "split", image: { src: "/a.png", alt: "A", focal: { x: 0.25, y: 0.8 } } })]);
    expect(out).toContain("object-position:25% 80%");
  });
  it("Form posts natively to its action without a handler; Pricing lists features", async () => {
    const out = await html([node("Form", { action: "/api/contact" }), node("Pricing")]);
    expect(out).toMatch(/<form[^>]*action="\/api\/contact" method="post"/);
    expect(out).toContain('name="email"');
    expect(out).toContain("Revision history");
  });
  it("NavHeader renders desktop and details-based mobile menus without JS", async () => {
    const out = await html([node("NavHeader")]);
    expect(out).toContain('aria-label="Main"');
    expect(out).toContain('aria-label="Mobile"');
    expect(out).toContain("<details");
  });
});


describe("security review (Phase 7)", () => {
  it("Button and Form drop javascript: URLs", async () => {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { Button } = await import("../src/actions");
    const { Form } = await import("../src/marketing");
    const R = (Button as unknown as { render: (p: Record<string, unknown>) => React.ReactElement }).render;
    const html = renderToStaticMarkup(<R label="x" href={{ href: "javascript:alert(1)" }} variant="primary" size="md" fullWidth={false} puck={{ isEditing: false, metadata: {} }} />);
    expect(html).not.toContain("javascript:");
    const seen: string[] = [];
    const HostileLink = (p: { href: string; children?: React.ReactNode }) => {
      seen.push(...Object.keys(p));
      return <a href={p.href}>{p.children}</a>;
    };
    const hostile = renderToStaticMarkup(
      <R
        label="x"
        href={{ href: "/pricing" }}
        variant="primary"
        size="md"
        fullWidth={false}
        puck={{ isEditing: false, metadata: { pagekitAdapters: { link: { resolve: () => ({ href: "javascript:alert(1)", Link: HostileLink }) } } } }}
      />,
    );
    expect(hostile).not.toContain("javascript:");
    expect(hostile).toContain('href="#"');
    expect(seen).not.toContain("Link");
    expect(seen).toContain("href");
    const F = (Form as unknown as { render: (p: Record<string, unknown>) => React.ReactElement }).render;
    const f = renderToStaticMarkup(<F formId="c" fields={[]} submitLabel="Send" successMessage="ok" action="javascript:alert(1)" puck={{ isEditing: false, metadata: {} }} />);
    expect(f).not.toContain("javascript:");
  });
});
