---
"@pagekitjs/editor": minor
"@pagekitjs/blocks": patch
"@pagekitjs/fields": patch
---

Selected-block chrome (#16): solid 2px accent outline with a label tab (block icon + label) on the top-left corner, a floating toolbar pill centred on the top edge (insert after, select parent, duplicate, delete) and a reorder rail on the left edge (move up / down). Hover is a thin 1px outline without the toolbar; a nested selection outlines its parent dashed; the page is no longer dimmed. The pieces flip inside at the page top, avoid each other and stay inside the canvas. Blocks: `Section` spaces its children (`space-y-4`) and headings use tight leading, so stacked blocks no longer touch. Fields: the responsive field's inner control is stacked, so its breakpoint label isn't truncated.
