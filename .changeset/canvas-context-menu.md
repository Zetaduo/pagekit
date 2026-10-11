---
"@pagekitjs/editor": minor
"@pagekitjs/fields": minor
---

Canvas context menu (#17): right-click, Shift+F10 or the Menu key on blocks (select parent, duplicate, copy, paste after, paste properties, insert before/after, move up/down, delete) and on empty drop areas (insert block here, paste here), inside the canvas iframe. Hosts customise it with the `contextMenu` prop. `Popover` now accepts a virtual anchor, `role="menu"`, `width="auto"` and a padding `className`.
