---
"@pagekitjs/fields": minor
"@pagekitjs/core": minor
"@pagekitjs/blocks": minor
---

Rich-text field (#29). `@pagekitjs/fields` adds a `rich-text` field type (in `defaultFields`): a Tiptap 3 editor, reusing the Tiptap packages Puck already depends on, loaded as a lazy chunk. Its fields-v2 toolbar has text style (paragraph / headings), bold, italic, underline, strike, inline code, link (the link field with its providers), bulleted and numbered lists, quote, code block, alignment, image (media modal) and clear formatting. Values are ProseMirror JSON; plain strings stay valid and render unchanged. `@pagekitjs/core` adds `renderRichText` / `<RichText>`, a server-safe renderer with an allow-list of nodes, marks and attributes (safe links and image sources only, no HTML injection), plus `plainTextToDoc`, `richTextToPlainText`, `isRichTextDoc`, `isRichTextEmpty` and `isSafeImageSrc`. `@pagekitjs/blocks`: the `Text` block's `text` prop is now a `rich-text` field; existing string values render exactly as before (no migration), and `BLOCK_FIELD_TYPES` includes `rich-text`.
