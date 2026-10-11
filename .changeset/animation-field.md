---
"@pagekitjs/core": minor
"@pagekitjs/fields": minor
"@pagekitjs/blocks": minor
"@pagekitjs/editor": minor
---

Motion (#27): an `animation` field (entrance preset, load / in-view / scroll trigger, duration, delay, easing presets or a cubic-bezier editor, stagger, parallax, hover/tap micro-interactions, opt-in spring physics, replay button) and a CSS-first runtime. `animationAttrs()` (core) emits data attributes and CSS variables only; `@pagekitjs/blocks` animates them with native scroll-driven animations under `prefers-reduced-motion: no-preference`, with a lazy fallback / spring island (`motion`) loaded by `MotionRuntime` only when needed. `Section` and `Box` gain the field (Motion section). The editor canvas keeps blocks static while editing; "Play animations" in the header plays them.
