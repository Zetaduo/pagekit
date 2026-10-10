"use client";
import type { FieldRenderProps } from "@pagekitjs/core";
import { useRef, type KeyboardEvent } from "react";
import type { CodeOptions } from "./code";
import { cx } from "./ui";

const INDENT = "  ";

/** Lightweight code editor: textarea + synced line gutter, Tab/Shift-Tab indent, Enter keeps indentation. */
export default function CodeEditor({ field, name, id, value, onChange, readOnly }: FieldRenderProps<string, CodeOptions>) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const gutter = useRef<HTMLDivElement>(null);
  const text = value ?? "";
  const lines = Math.max(1, text.split("\n").length);
  const rows = field.rows ?? 8;
  const edit = (next: string, start: number, end = start) => {
    onChange(next);
    requestAnimationFrame(() => ta.current?.setSelectionRange(start, end));
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (readOnly) return;
    const el = e.currentTarget;
    const { selectionStart: s, selectionEnd: en } = el;
    if (e.key === "Tab") {
      e.preventDefault();
      const ls = text.lastIndexOf("\n", s - 1) + 1;
      if (e.shiftKey) {
        const block = text.slice(ls, en);
        const out = block.replace(/^ {1,2}/gm, "");
        const first = block.match(/^ {0,2}/)![0].length;
        edit(text.slice(0, ls) + out + text.slice(en), Math.max(ls, s - first), en - (block.length - out.length));
      } else if (s !== en && text.slice(s, en).includes("\n")) {
        const block = text.slice(ls, en);
        const out = block.replace(/^/gm, INDENT);
        edit(text.slice(0, ls) + out + text.slice(en), s + INDENT.length, en + (out.length - block.length));
      } else edit(text.slice(0, s) + INDENT + text.slice(en), s + INDENT.length);
    } else if (e.key === "Enter") {
      const ls = text.lastIndexOf("\n", s - 1) + 1;
      const indent = text.slice(ls).match(/^[ \t]*/)![0];
      if (!indent) return;
      e.preventDefault();
      edit(`${text.slice(0, s)}\n${indent}${text.slice(en)}`, s + 1 + indent.length);
    }
  };
  return (
    <div className={cx("overflow-hidden rounded-ui-sm border border-ui-border-input bg-ui-panel focus-within:ring-2 focus-within:ring-ui-accent", readOnly && "border-transparent bg-ui-subtle")}>
      <div className="flex h-7 items-center justify-between border-b border-ui-divider px-2">
        <span className="font-ui-mono text-[10px] tracking-wide text-ui-tertiary uppercase" data-pk-code-language="">{field.language ?? "plaintext"}</span>
        <span className="font-ui-mono text-[10px] text-ui-tertiary">{lines} {lines === 1 ? "line" : "lines"}</span>
      </div>
      <div className="flex font-ui-mono text-[12px] leading-[18px]">
        <div ref={gutter} aria-hidden className="shrink-0 overflow-hidden border-r border-ui-divider bg-ui-subtle px-2 py-2 text-right text-ui-tertiary select-none" style={{ height: rows * 18 + 16 }}>
          {Array.from({ length: lines }, (_, i) => <div key={i}>{i + 1}</div>)}
        </div>
        <textarea ref={ta} id={id} aria-label={field.label ?? name} spellCheck={false} autoCapitalize="off" autoComplete="off" wrap="off"
          readOnly={readOnly} value={text} rows={rows} maxLength={field.maxLength}
          onChange={(e) => onChange(e.currentTarget.value)} onKeyDown={onKey}
          onScroll={(e) => { if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop; }}
          className="min-w-0 flex-1 resize-y bg-transparent px-2 py-2 whitespace-pre text-ui-text outline-none"
          style={{ height: rows * 18 + 16, tabSize: 2 }} />
      </div>
    </div>
  );
}
