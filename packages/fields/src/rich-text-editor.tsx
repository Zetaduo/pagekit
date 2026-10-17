"use client";
import { isSafeHref, isSafeImageSrc, plainTextToDoc, type FieldRenderProps, type LinkValue, type RichTextValue } from "@pagekitjs/core";
import { Extension, mergeAttributes, Node, type Editor } from "@tiptap/core";
import Blockquote from "@tiptap/extension-blockquote";
import Bold from "@tiptap/extension-bold";
import Code from "@tiptap/extension-code";
import CodeBlock from "@tiptap/extension-code-block";
import Document from "@tiptap/extension-document";
import HardBreak from "@tiptap/extension-hard-break";
import Heading, { type Level } from "@tiptap/extension-heading";
import Italic from "@tiptap/extension-italic";
import Link from "@tiptap/extension-link";
import { BulletList, ListItem, OrderedList } from "@tiptap/extension-list";
import Paragraph from "@tiptap/extension-paragraph";
import Strike from "@tiptap/extension-strike";
import Text from "@tiptap/extension-text";
import TextAlign from "@tiptap/extension-text-align";
import Underline from "@tiptap/extension-underline";
import { history, redo, undo } from "@tiptap/pm/history";
import { Plugin } from "@tiptap/pm/state";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import {
  AlignCenter, AlignLeft, AlignRight, Bold as BoldIcon, Code as CodeIcon, Image as ImageIcon, Italic as ItalicIcon,
  Link as LinkIcon, List, ListOrdered, Quote, RemoveFormatting, SquareCode, Strikethrough, Underline as UnderlineIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { LinkInput } from "./link";
import { useMediaPicker } from "./media";
import type { RichTextOptions } from "./rich-text";
import { cx, MiniSelect, Popover } from "./ui";

/** Minimal block image node (src/alt/title/width/height); the renderer re-checks every attribute. */
const Image = Node.create({
  name: "image",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => ({ src: { default: null }, alt: { default: "" }, title: { default: null }, width: { default: null }, height: { default: null } }),
  parseHTML: () => [{ tag: "img[src]", getAttrs: (el) => (isSafeImageSrc((el as HTMLElement).getAttribute("src")) ? null : false) }],
  renderHTML: ({ HTMLAttributes }) => ["img", mergeAttributes(HTMLAttributes)],
});

/** The field-level history command for an undo/redo key press (Ctrl or Cmd, like Puck's own hotkeys), if any. */
function historyCommand(e: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "shiftKey" | "altKey">) {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return null;
  const key = e.key.toLowerCase();
  if (key === "z") return e.shiftKey ? redo : undo;
  if (key === "y" && !e.shiftKey) return redo;
  return null;
}

/**
 * Undo/redo inside the field (Puck's own history still records each committed value). Puck listens for Ctrl/Cmd+Z
 * on the whole document, so a key press the field handles must not bubble there: otherwise one press undoes the
 * field step AND a Puck history entry (which can drop the selection and revert unrelated edits). With nothing left
 * to undo in the field, the key bubbles and Puck's undo runs as usual.
 */
const History = Extension.create({
  name: "pkHistory",
  addProseMirrorPlugins: () => [
    history(),
    new Plugin({
      props: {
        handleKeyDown(view, event) {
          const cmd = historyCommand(event);
          if (!cmd || !cmd(view.state, view.dispatch)) return false;
          event.stopPropagation();
          return true;
        },
      },
    }),
  ],
});

const toContent = (v: RichTextValue) => (!v ? "" : typeof v === "string" ? plainTextToDoc(v) : v);
const EMPTY = { type: "doc", content: [{ type: "paragraph" }] };
/** Structural equality of the editor document and a stored value (key order and default attrs don't matter). */
function sameDoc(editor: Editor, v: RichTextValue): boolean {
  try { return editor.schema.nodeFromJSON(toContent(v) || EMPTY).eq(editor.state.doc); } catch { return false; }
}
/** The editor view is attached (Tiptap mounts it in EditorContent). */
const mounted = (editor: Editor) => { try { return !editor.isDestroyed && !!editor.view.dom; } catch { return false; } };

const btn = "inline-flex size-6.5 shrink-0 items-center justify-center rounded-ui-sm text-ui-secondary transition-colors duration-120 hover:bg-ui-raised hover:text-ui-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent disabled:opacity-50 aria-pressed:bg-ui-raised aria-pressed:text-ui-text aria-pressed:shadow-[0_1px_2px_rgb(0_0_0/0.14),0_0_0_1px_var(--pagekit-ui-divider)]";

function Btn({ label, active, onClick, children, disabled, btnRef, expanded }: {
  label: string; active?: boolean; onClick: () => void; children: ReactNode; disabled?: boolean; btnRef?: React.Ref<HTMLButtonElement>; expanded?: boolean;
}) {
  return (
    <button ref={btnRef} type="button" className={btn} aria-label={label} title={label} aria-pressed={active === undefined ? undefined : active}
      aria-expanded={expanded} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={onClick}>
      {children}
    </button>
  );
}
const Sep = () => <span aria-hidden className="mx-0.5 h-4 w-px shrink-0 bg-ui-divider" />;
const I = { size: 14, strokeWidth: 1.75, "aria-hidden": true } as const;

/** Clicks inside a nested popover (the link field's source picker) don't close the link popover. */
const insideNested = (e: Event) => {
  const pop = (e.target as Element | null)?.closest?.("[data-pk-popover]");
  return !!pop && !pop.querySelector("[data-pk-rich-link]");
};

function LinkButton({ editor, p, active }: { editor: Editor; p: FieldRenderProps<RichTextValue, RichTextOptions>; active: boolean }) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<LinkValue | null>(null);
  const label = p.field.label ?? p.name;
  const openPopover = () => {
    const a = editor.getAttributes("link");
    setDraft(a.href ? { href: a.href, target: a.target === "_blank" ? "_blank" : "_self" } : null);
    setOpen(true);
  };
  const apply = () => {
    const chain = editor.chain().focus().extendMarkRange("link");
    if (draft?.href && isSafeHref(draft.href)) chain.setLink({ href: draft.href, target: draft.target === "_blank" ? "_blank" : null }).run();
    else chain.unsetLink().run();
    setOpen(false);
  };
  return (
    <>
      <Btn btnRef={anchor} label="Link" active={active} expanded={open} onClick={() => (open ? setOpen(false) : openPopover())}><LinkIcon {...I} /></Btn>
      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} container={p.ctx.portalContainer} label={`${label}: link`} width={300} ignore={insideNested}>
        <div className="flex flex-col gap-3" data-pk-rich-link="">
          <LinkInput field={{ type: "link", label: `${label} link`, advanced: false }} name={`${p.name}-link`} value={draft} onChange={setDraft} ctx={p.ctx} />
          <div className="flex justify-end gap-2">
            {active ? <button type="button" className="h-7 rounded-ui-sm px-2 text-ui-label font-medium text-ui-secondary hover:bg-ui-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent" onClick={() => { editor.chain().focus().extendMarkRange("link").unsetLink().run(); setOpen(false); }}>Remove</button> : null}
            <button type="button" className="h-7 rounded-ui-sm bg-ui-primary px-3 text-ui-label font-medium text-ui-on-primary hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent disabled:opacity-50" disabled={!!draft?.href && !isSafeHref(draft.href)} onClick={apply}>Apply</button>
          </div>
        </div>
      </Popover>
    </>
  );
}

export default function RichTextEditor(p: FieldRenderProps<RichTextValue, RichTextOptions>) {
  const { field, value, onChange, readOnly, ctx } = p;
  const levels = (field.headings ?? [2, 3, 4]).filter((l) => l >= 1 && l <= 6) as Level[];
  const valueRef = useRef(value);
  valueRef.current = value;
  const label = field.label ?? p.name;
  const editor = useEditor({
    immediatelyRender: true,
    editable: !readOnly,
    extensions: [
      Document, Paragraph, Text, HardBreak, History, Bold, Italic, Underline, Strike, Code,
      ...(levels.length ? [Heading.configure({ levels })] : []),
      BulletList, OrderedList, ListItem, Blockquote, CodeBlock, Image,
      Link.configure({ openOnClick: false, autolink: false, linkOnPaste: false, HTMLAttributes: { target: null, rel: null, class: null }, isAllowedUri: (url) => isSafeHref(url) }),
      TextAlign.configure({ types: ["heading", "paragraph"], alignments: ["left", "center", "right"] }),
    ],
    content: toContent(value),
    editorProps: { attributes: { "aria-label": label, role: "textbox", "aria-multiline": "true", class: "pk-rich-content" } },
    onUpdate: ({ editor: e, transaction }) => {
      // Only real edits are saved: selecting a block must not rewrite a legacy string as a document.
      if (!transaction.docChanged) return;
      if (sameDoc(e, valueRef.current)) return;
      const next: RichTextValue = e.isEmpty ? "" : (e.getJSON() as RichTextValue);
      onChange(next);
    },
  });
  // Outside changes (Puck undo, AI, another inspector) replace the content without echoing an update. Our own
  // edits come back through Puck as equal documents and are ignored, so the selection is kept.
  useEffect(() => {
    if (!mounted(editor) || sameDoc(editor, value)) return;
    editor.commands.setContent(toContent(value), { emitUpdate: false });
  }, [value, editor]);
  useEffect(() => { if (mounted(editor)) editor.setEditable(!readOnly); }, [readOnly, editor]);

  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"), italic: e.isActive("italic"), underline: e.isActive("underline"), strike: e.isActive("strike"), code: e.isActive("code"),
      link: e.isActive("link"), bullet: e.isActive("bulletList"), ordered: e.isActive("orderedList"), quote: e.isActive("blockquote"), codeBlock: e.isActive("codeBlock"),
      level: (levels.find((l) => e.isActive("heading", { level: l })) ?? 0) as number,
      align: e.isActive({ textAlign: "center" }) ? "center" : e.isActive({ textAlign: "right" }) ? "right" : "left",
    }),
  });
  const { pick, modal, available } = useMediaPicker(ctx.transport?.media, ctx.portalContainer);
  const insertImage = async () => {
    const [it] = (await pick({ accept: ["image/"], focal: false, title: "Insert image" })) ?? [];
    if (it && isSafeImageSrc(it.src)) editor.chain().focus().insertContent({ type: "image", attrs: { src: it.src, alt: it.alt ?? "", width: it.width ?? null, height: it.height ?? null } }).run();
  };
  const c = () => editor.chain().focus();
  const rows = field.rows ?? 5;
  return (
    <div data-pk-rich-editor="" data-disabled={readOnly || undefined}
      className="overflow-hidden rounded-ui-sm border border-transparent bg-ui-sunken hover:border-ui-border-input focus-within:border-ui-accent focus-within:ring-2 focus-within:ring-ui-accent/25">
      {!readOnly ? (
        <div role="toolbar" aria-label={`${label} formatting`} className="flex flex-wrap items-center gap-px border-b border-ui-divider px-1 py-1">
          {levels.length ? (
            <div className="w-[6.25rem]">
              <MiniSelect label="Text style" value={s.level} options={[{ value: 0, label: "Paragraph" }, ...levels.map((l) => ({ value: l, label: `Heading ${l}` }))]}
                onChange={(l) => (l ? c().setHeading({ level: l as Level }).run() : c().setParagraph().run())} />
            </div>
          ) : null}
          <Btn label="Bold" active={s.bold} onClick={() => c().toggleBold().run()}><BoldIcon {...I} /></Btn>
          <Btn label="Italic" active={s.italic} onClick={() => c().toggleItalic().run()}><ItalicIcon {...I} /></Btn>
          <Btn label="Underline" active={s.underline} onClick={() => c().toggleUnderline().run()}><UnderlineIcon {...I} /></Btn>
          <Btn label="Strikethrough" active={s.strike} onClick={() => c().toggleStrike().run()}><Strikethrough {...I} /></Btn>
          <Btn label="Inline code" active={s.code} onClick={() => c().toggleCode().run()}><CodeIcon {...I} /></Btn>
          <LinkButton editor={editor} p={p} active={s.link} />
          <Sep />
          <Btn label="Bulleted list" active={s.bullet} onClick={() => c().toggleBulletList().run()}><List {...I} /></Btn>
          <Btn label="Numbered list" active={s.ordered} onClick={() => c().toggleOrderedList().run()}><ListOrdered {...I} /></Btn>
          <Btn label="Quote" active={s.quote} onClick={() => c().toggleBlockquote().run()}><Quote {...I} /></Btn>
          <Btn label="Code block" active={s.codeBlock} onClick={() => c().toggleCodeBlock().run()}><SquareCode {...I} /></Btn>
          <Sep />
          <Btn label="Align left" active={s.align === "left"} onClick={() => c().setTextAlign("left").run()}><AlignLeft {...I} /></Btn>
          <Btn label="Align center" active={s.align === "center"} onClick={() => c().setTextAlign("center").run()}><AlignCenter {...I} /></Btn>
          <Btn label="Align right" active={s.align === "right"} onClick={() => c().setTextAlign("right").run()}><AlignRight {...I} /></Btn>
          {available && field.images !== false ? <><Sep /><Btn label="Insert image" onClick={() => void insertImage()}><ImageIcon {...I} /></Btn></> : null}
          <Btn label="Clear formatting" onClick={() => c().unsetAllMarks().clearNodes().run()}><RemoveFormatting {...I} /></Btn>
        </div>
      ) : null}
      <div className={cx("pk-rich-scroll max-h-96 overflow-y-auto px-2 py-1.5 text-ui-body text-ui-text")} style={{ minHeight: rows * 20 + 12 }}>
        <EditorContent editor={editor} />
      </div>
      {modal}
    </div>
  );
}
