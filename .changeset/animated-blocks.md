---
"@pagekitjs/blocks": minor
"@pagekitjs/core": minor
"@pagekitjs/editor": minor
---

Animated blocks (#28): band blocks, Gallery, Section and Box get the `animation` field with tasteful defaults (staggered in-view reveals, Hero fade-up on load, hover lift on Cards); Hero layered parallax; LogoCloud marquee (CSS, paused on hover, static under reduced motion); Stats count-up island (server renders the final number); new `Testimonials` block (grid or scroll-snap carousel with an optional autoplay island); Accordion/FAQ height transitions and a Tabs panel fade. Theme: motion tokens (`--pagekit-duration-*`, `--pagekit-ease-*`) with a "Motion" section in the Theme tab; `animationItemAttrs(i, value)` and `interactionAttrs(value)` in core.
