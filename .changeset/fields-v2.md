---
"@pagekitjs/fields": minor
"@pagekitjs/editor": minor
"@pagekitjs/core": minor
"@pagekitjs/blocks": patch
---

Fields v2 (#25): a design-tool inspector. Block title row with a ⋯ block menu; collapsible caret sections (Content, Layout, Size, Spacing, Typography, Background, Border, Effects) with collapse state persisted in the UI state store; fields pick a section with the new manifest `section` key (or `metadata.pagekit.section`), otherwise one is inferred. Compact inline label-left rows (`layout`), half-width pairs with in-input labels (`width: "half"`), icon and text segmented controls (option `icon`), a redesigned switch, slider (`metadata.pagekit.control: "slider"`), select, colour row with token chip, typography row and "+" shadow effect rows, and a new box-model spacing editor (dashed margin box, padding box, Auto, edge handles, centre link). New violet accent and neutral dark palette (`--pagekit-ui-*`), 28px controls. Field APIs and stored values are unchanged.
