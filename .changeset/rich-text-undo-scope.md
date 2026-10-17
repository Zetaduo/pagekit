---
"@pagekitjs/fields": patch
---

rich-text: Ctrl/Cmd+Z and Ctrl/Cmd+Y (Shift+Z) handled by the field's own history no longer bubble to Puck's document-level undo, so one key press undoes one field step instead of also reverting a Puck history entry (which could drop the selection and other edits). With nothing left to undo in the field, the key press reaches Puck as before.
