---
"@pagekitjs/fields": patch
---

Popovers are collision-aware: the shared `Popover` uses `@floating-ui/react-dom` (flip, shift, size, autoUpdate), so selects and pickers near the bottom of the panel open upward, shift away from edges, and cap their height to the available space. Portal scoping, keyboard and focus behaviour are unchanged.
