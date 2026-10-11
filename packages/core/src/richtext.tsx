/**
 * Rich text (#29): the stored value, plain-text back-compat and a server-safe renderer.
 *
 * Values are Tiptap/ProseMirror JSON (`{ type: "doc", content: [...] }`) or, for content saved before the field
 * became rich, a plain string. Rendering walks the JSON into React elements with an allow-list of nodes, marks and
 * attributes: there is no `dangerouslySetInnerHTML`, unknown nodes keep only their text, unknown marks and
 * attributes are dropped, link hrefs must pass `isSafeHref` and image sources must be http(s), `/` or `data:image/`.
 * It imports nothing from Tiptap, so it runs in React Server Components with zero client JS.
 */
import { createElement, Fragment, type ReactNode } from "react";
import { isSafeHref } from "./values";

/** One ProseMirror JSON node. */
export interface RichTextNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: RichTextNode[];
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
  text?: string;
}
/** A rich-text document. */
export interface RichTextDoc extends RichTextNode { type: "doc"; content?: RichTextNode[] }
/** What a `rich-text` field stores: a document, or a legacy plain string (rendered as before). */
export type RichTextValue = RichTextDoc | string | null | undefined;

export const isRichTextDoc = (v: unknown): v is RichTextDoc =>
  !!v && typeof v === "object" && (v as RichTextNode).type === "doc";

/** A plain string as a document: one paragraph per line, blank lines become empty paragraphs. */
export function plainTextToDoc(text: string): RichTextDoc {
  return { type: "doc", content: text.split(/\r?\n/).map((line) => (line ? { type: "paragraph", content: [{ type: "text", text: line }] } : { type: "paragraph" })) };
}

/** Plain text of a value (search, summaries, meta descriptions). */
export function richTextToPlainText(v: RichTextValue): string {
  if (!v) return "";
  if (typeof v === "string") return v;
  const blocks: string[] = [];
  const inline = (n: RichTextNode): string => (n.type === "text" ? n.text ?? "" : n.type === "hardBreak" ? "\n" : (n.content ?? []).map(inline).join(""));
  const walk = (n: RichTextNode) => {
    if (n.type === "paragraph" || n.type === "heading" || n.type === "codeBlock") blocks.push(inline(n));
    else (n.content ?? []).forEach(walk);
  };
  walk(v);
  return blocks.join("\n");
}

/** True when the value has no text and no images. */
export function isRichTextEmpty(v: RichTextValue): boolean {
  if (!v) return true;
  if (typeof v === "string") return v.trim() === "";
  const has = (n: RichTextNode): boolean => n.type === "image" || n.type === "horizontalRule" || (n.type === "text" && !!n.text?.trim()) || (n.content ?? []).some(has);
  return !has(v);
}

const SAFE_SRC = /^(https?:\/\/|\/(?!\/)|data:image\/(png|jpe?g|gif|webp|avif|svg\+xml)[;,])/i;
/** Image sources a rich-text document may reference. */
export const isSafeImageSrc = (src: unknown): src is string => typeof src === "string" && SAFE_SRC.test(src.trim());

const ALIGN = new Set(["left", "center", "right", "justify"]);
const str = (v: unknown, max = 500) => (typeof v === "string" ? v.slice(0, max) : undefined);
const alignStyle = (a?: Record<string, unknown>) => {
  const t = a?.textAlign;
  return typeof t === "string" && ALIGN.has(t) && t !== "left" ? { textAlign: t as "center" } : undefined;
};

export interface RichTextRenderOptions {
  /** Heading levels allowed in output (others render as the nearest allowed level). Default 1–6. */
  headings?: readonly number[];
  /** Key prefix (multiple documents in one list). */
  keyPrefix?: string;
}

function renderMarks(text: ReactNode, marks: RichTextNode["marks"], key: string): ReactNode {
  let out = text;
  for (const [i, m] of (marks ?? []).entries()) {
    const k = `${key}m${i}`;
    switch (m.type) {
      case "bold": out = createElement("strong", { key: k }, out); break;
      case "italic": out = createElement("em", { key: k }, out); break;
      case "underline": out = createElement("u", { key: k }, out); break;
      case "strike": out = createElement("s", { key: k }, out); break;
      case "code": out = createElement("code", { key: k }, out); break;
      case "link": {
        const href = str(m.attrs?.href, 2000);
        if (!href || !isSafeHref(href)) break; // unsafe link: keep the text, drop the anchor
        const blank = m.attrs?.target === "_blank";
        const rel = [blank ? "noopener noreferrer" : "", ...(str(m.attrs?.rel)?.split(/\s+/).filter((r) => ["nofollow", "sponsored", "ugc"].includes(r)) ?? [])].filter(Boolean).join(" ");
        out = createElement("a", { key: k, href, target: blank ? "_blank" : undefined, rel: rel || undefined }, out);
        break;
      }
      default: break; // unknown mark: dropped
    }
  }
  return out;
}

function renderNode(n: RichTextNode, key: string, o: RichTextRenderOptions): ReactNode {
  if (!n || typeof n !== "object") return null;
  const kids = () => (Array.isArray(n.content) ? n.content.map((c, i) => renderNode(c, `${key}.${i}`, o)) : null);
  const a = n.attrs;
  switch (n.type) {
    case "text": return typeof n.text === "string" ? renderMarks(n.text, n.marks, key) : null;
    case "doc": return createElement(Fragment, { key }, kids());
    case "paragraph": return createElement("p", { key, style: alignStyle(a) }, kids());
    case "heading": {
      const levels = o.headings?.length ? o.headings : [1, 2, 3, 4, 5, 6];
      const want = Math.min(6, Math.max(1, Number(a?.level) || 2));
      const level = levels.includes(want) ? want : levels.reduce((b, l) => (Math.abs(l - want) < Math.abs(b - want) ? l : b), levels[0]!);
      return createElement(`h${level}`, { key, style: alignStyle(a) }, kids());
    }
    case "bulletList": return createElement("ul", { key }, kids());
    case "orderedList": {
      const start = Number(a?.start);
      return createElement("ol", { key, start: Number.isInteger(start) && start > 1 ? start : undefined }, kids());
    }
    case "listItem": return createElement("li", { key }, kids());
    case "blockquote": return createElement("blockquote", { key }, kids());
    case "codeBlock": return createElement("pre", { key }, createElement("code", null, kids()));
    case "hardBreak": return createElement("br", { key });
    case "horizontalRule": return createElement("hr", { key });
    case "image": {
      if (!isSafeImageSrc(a?.src)) return null;
      const w = Number(a?.width), h = Number(a?.height);
      return createElement("img", { key, src: a.src, alt: str(a?.alt) ?? "", title: str(a?.title), width: w > 0 ? w : undefined, height: h > 0 ? h : undefined, loading: "lazy" });
    }
    default: return createElement(Fragment, { key }, kids()); // unknown node: keep its children (text), drop the wrapper
  }
}

/**
 * Renders a rich-text value to React elements (server or client). Legacy plain strings render as text (wrap the
 * output in an element with `white-space: pre-line` to keep their line breaks, as the textarea field did).
 */
export function renderRichText(v: RichTextValue, options: RichTextRenderOptions = {}): ReactNode {
  if (!v) return null;
  if (typeof v === "string") return v;
  if (!isRichTextDoc(v)) return null;
  return renderNode(v, options.keyPrefix ?? "rt", options);
}

/** `<RichText value={...} />`: same as `renderRichText`, as a component. */
export function RichText({ value, headings }: { value: RichTextValue; headings?: readonly number[] }) {
  return createElement(Fragment, null, renderRichText(value, { headings }));
}
