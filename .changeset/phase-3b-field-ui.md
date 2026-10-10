---
"@pagekitjs/fields": minor
"@pagekitjs/editor": minor
---

Phase 3b: pagekit's own UI for every Puck field type (text, textarea, number, select, radio, array, object, external, richtext frame, custom frame) with `FieldShell` (humanised labels, description, validation errors), `Modal`, and sub-field/portal/error contexts. The editor wires them by default (`fieldUI="puck"` opts out), restyles the action bar, field labels, drop zones and drag items, and opens the left panel as an overlay below 840px. Editor UI tokens adjusted for WCAG AA (light tertiary, input borders, dark danger).
