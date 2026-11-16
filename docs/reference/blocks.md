# Blocks (`@pagekitjs/blocks`)

`basicBlocks` is the neutral set: layout, typography, actions, media, and content sections (`marketingPreset` is the
section group — heroes, pricing tables, FAQs — not a commerce integration). Every block is token-driven
(`pk-*` utilities over `--pagekit-*` variables), renders as a React Server Component, and keeps client code to a
small island. None of them import a router, a data client, or a checkout. A product grid, a cart, or anything
else that calls your backend is a host block: share its schema, and register the render in the app that draws it.
See [Headless runtime](../guides/headless.md).

| Block | Highlights |
|---|---|
| `Hero` | centered / split / image background (token scrim), eyebrow, two CTAs, focal-aware image, gradient background, min height |
| `NavHeader` | brand/logo, links, CTA, sticky, mobile menu via `<details>` (no JS) |
| `Footer` | brand + tagline, link columns (nested arrays), copyright |
| `Banner` | announcement bar with icon + link |
| `Cards` | image/title/body/link cards, responsive columns, elevated/outline/flat |
| `FeatureGrid` | icon features, responsive columns, tile/plain icons, left/center |
| `Steps` | numbered process |
| `Stats` | metrics (`<dl>`), responsive columns, dividers, count-up island (server renders the final number) |
| `LogoCloud` | logos or wordmarks, grayscale, responsive columns, or a CSS marquee (paused on hover/focus, static under reduced motion) |
| `Testimonial` | quote, avatar, rating, centered/card |
| `Testimonials` | several quotes as a grid or a scroll-snap carousel (prev/next, optional autoplay island that pauses on hover/focus/hidden tab, off in the editor and under reduced motion) |
| `Pricing` | plans with features (one per line), highlighted plan + badge |
| `CTA` | band or card, centered/inline, gradient |
| `FAQ` | questions in `<details>`, optional escaped FAQPage JSON-LD |
| `Accordion` | `<details name>` exclusive groups (native, no JS) |
| `Tabs` | ARIA tabs island (roving tabindex, arrows/Home/End) |
| `Form` | fields array (text/email/tel/textarea/select/checkbox, half/full width) + submit contract |

## Motion (#28)

Band blocks (Hero, Cards, FeatureGrid, Steps, Stats, LogoCloud, Testimonial(s), Pricing, CTA, FAQ), `Section`, `Box`
and `Gallery` have an `animation` field in a "Motion" inspector section (see [fields → Motion](fields.md#motion)).

- Entrances animate the band's content, never its background. Grids stagger their intro and items; hover/tap
  effects apply per item (Cards default to a hover lift).
- New blocks get subtle defaults: Hero fades up on load (staggered), grids reveal in view with a 60–100 ms stagger,
  Testimonial/CTA zoom in. Stored pages without the prop stay static.
- Hero parallax (field "Parallax") moves the media layer (background or split image) with a scroll timeline.
- Accordion/FAQ open with a height transition where `interpolate-size` is supported; Tabs fade the new panel in.
- Every variant renders its final state without JS, under reduced motion and in the editor canvas.
- Easing/duration tokens: `--pagekit-duration-fast|base|slow` and `--pagekit-ease-standard|out|in-out`, editable in
  the Theme tab ("Motion"); a block's default duration follows `--pagekit-duration-slow`.

## Responsive props

Columns etc. use the `responsive` field. Blocks turn `{ base, sm?, md?, lg? }` into CSS variables with `rvars("pk-c", v)`
(unset breakpoints are written as `initial`, so nested blocks never inherit an ancestor's override) and read them with
literal Tailwind classes (`rcols`). Plain numbers still work (`base` only).

## Form submit contract

No backend is bundled. Pass a handler as render metadata:

```tsx
<PageRender kit={kit} data={data} metadata={{ onFormSubmit: async ({ formId, data }) => { await fetch("/api/forms", { method: "POST", body: JSON.stringify({ formId, data }) }); } }} />
```

Resolve → the success message replaces the form; throw → the error is shown. Without a handler the form posts natively
to its `action` (if set). In the editor submits are ignored.

## Placeholder images

When an image is empty, `Image`, `Gallery` and the split `Hero` render a placeholder sized to the block's aspect ratio (e.g. 1200×675 for 16:9) with `alt="Placeholder image"`, instead of a "No image" box. The image field's empty preview uses the same setting. The default is `placeholderSrc({ width, height, text })` from `@pagekitjs/core`: a tiny inline SVG data URI. It needs no network, is safe to render on the server, and always produces the same output. Configure it with `metadata.placeholderImage` on `<PageRender>` and `<PageEditor>`:

```tsx
<PageRender kit={kit} data={data} metadata={{ placeholderImage: false }} />            // off: "No image" / muted box
<PageRender metadata={{ placeholderImage: { scope: "editor" } }} … />                  // only while editing
<PageEditor metadata={{ placeholderImage: ({ width, height, text }) => `/ph/${width}x${height}.svg` }} … />
// Example only (adds a third-party request per placeholder):
const placehold = ({ width, height, text = "Image" }) => `https://placehold.co/${width}x${height}/png?text=${encodeURIComponent(text)}`;
<PageRender metadata={{ placeholderImage: { url: placehold, scope: "all" } }} … />
```

Default: on, in both the editor and the public render. To turn off the preview for a single image field, use `{ type: "image", placeholder: false }`.
