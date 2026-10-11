import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { isRichTextEmpty, plainTextToDoc, renderRichText, richTextToPlainText, RichText, type RichTextDoc, type RichTextNode } from "../src";

const html = (v: Parameters<typeof renderRichText>[0], headings?: number[]) => renderToStaticMarkup(<RichText value={v} headings={headings} />);
const doc = (...content: object[]): RichTextDoc => ({ type: "doc", content: content as RichTextNode[] });
const p = (...content: object[]) => ({ type: "paragraph", content });
const t = (text: string, marks?: object[]) => ({ type: "text", text, ...(marks ? { marks } : {}) });

describe("renderRichText", () => {
  it("renders plain strings unchanged (back-compat) and escapes them", () => {
    expect(html("Line 1\nLine 2")).toBe("Line 1\nLine 2");
    expect(html("<script>alert(1)</script>")).toBe("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html(null)).toBe("");
  });

  it("renders the allowed nodes and marks", () => {
    const out = html(doc(
      { type: "heading", attrs: { level: 2, textAlign: "center" }, content: [t("Title")] },
      p(t("b", [{ type: "bold" }]), t("i", [{ type: "italic" }]), t("u", [{ type: "underline" }]), t("s", [{ type: "strike" }]), t("c", [{ type: "code" }]), { type: "hardBreak" }),
      { type: "bulletList", content: [{ type: "listItem", content: [p(t("one"))] }] },
      { type: "orderedList", attrs: { start: 3 }, content: [{ type: "listItem", content: [p(t("three"))] }] },
      { type: "blockquote", content: [p(t("q"))] },
      { type: "codeBlock", content: [t("x < y")] },
      { type: "horizontalRule" },
      { type: "image", attrs: { src: "/a.png", alt: "A", width: 10 } },
    ));
    expect(out).toBe('<h2 style="text-align:center">Title</h2><p><strong>b</strong><em>i</em><u>u</u><s>s</s><code>c</code><br/></p><ul><li><p>one</p></li></ul><ol start="3"><li><p>three</p></li></ol><blockquote><p>q</p></blockquote><pre><code>x &lt; y</code></pre><hr/><img src="/a.png" alt="A" width="10" loading="lazy"/>');
  });

  it("renders safe links with noopener for new tabs", () => {
    expect(html(doc(p(t("go", [{ type: "link", attrs: { href: "/pricing", target: "_blank", rel: "nofollow evil" } }])))))
      .toBe('<p><a href="/pricing" target="_blank" rel="noopener noreferrer nofollow">go</a></p>');
  });

  describe("XSS", () => {
    it.each(["javascript:alert(1)", " JaVaScRiPt:alert(1)", "data:text/html,<script>", "vbscript:x"])("drops the anchor for %s but keeps the text", (href) => {
      expect(html(doc(p(t("x", [{ type: "link", attrs: { href } }]))))).toBe("<p>x</p>");
    });
    it.each(["javascript:alert(1)", "data:image/svg+xml;base64,PHN2Zz4=", "//evil.com/a.png", 42])("drops images with src %s", (src) => {
      expect(html(doc({ type: "image", attrs: { src } }))).toBe("");
    });
    it("ignores unknown nodes, marks and attributes; text is always escaped", () => {
      const out = html(doc(
        { type: "script", content: [t("alert(1)")] },
        { type: "paragraph", attrs: { onclick: "x", style: "color:red", textAlign: "expression(x)" }, content: [t("<img src=x onerror=alert(1)>", [{ type: "evil", attrs: { onclick: "x" } }])] },
        { type: "heading", attrs: { level: '1" onclick="x' }, content: [t("h")] },
      ));
      expect(out).toBe("alert(1)<p>&lt;img src=x onerror=alert(1)&gt;</p><h2>h</h2>");
      expect(out).not.toMatch(/onclick|style=/);
    });
    it("survives malformed input", () => {
      expect(html({ type: "doc", content: [null as never, { type: "text" } as never, { type: "paragraph", content: "x" as never }] })).toBe("<p></p>");
      expect(html({ type: "nope" } as never)).toBe("");
    });
  });

  it("clamps heading levels to the allowed ones", () => {
    expect(html(doc({ type: "heading", attrs: { level: 1 }, content: [t("a")] }), [2, 3])).toBe("<h2>a</h2>");
  });
});

describe("helpers", () => {
  it("plainTextToDoc / richTextToPlainText round-trip", () => {
    const d = plainTextToDoc("a\n\nb");
    expect(d.content).toHaveLength(3);
    expect(richTextToPlainText(d)).toBe("a\n\nb");
    expect(richTextToPlainText("x")).toBe("x");
  });
  it("isRichTextEmpty", () => {
    expect(isRichTextEmpty(undefined)).toBe(true);
    expect(isRichTextEmpty(" ")).toBe(true);
    expect(isRichTextEmpty(doc(p()))).toBe(true);
    expect(isRichTextEmpty(doc({ type: "image", attrs: { src: "/a.png" } }))).toBe(false);
    expect(isRichTextEmpty(doc(p(t("a"))))).toBe(false);
  });
});
