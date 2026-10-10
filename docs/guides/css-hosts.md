# Hosting pagekit CSS (host matrix)

Every pagekit stylesheet is scoped to `.pagekit__root` at build time, so pagekit CSS can't reach host markup. The
CSS host matrix tests the other direction too: host CSS must not reach blocks. It runs in CI as
`apps/catalogue/e2e/host-matrix.spec.ts`. For each host, the computed styles of every element in a rendered page
must equal the no-host baseline, and every host element must look the same with and without pagekit CSS (in
both load orders).

| Host CSS | Use | Why |
|---|---|---|
| none / Tailwind **v4** (layered) | `@pagekitjs/blocks/styles.css` | Host rules live in cascade layers. Our scoped rules win by specificity inside the same layers. |
| Tailwind **v3** (unlayered) | `@pagekitjs/blocks/styles.important.css` | Unlayered host rules beat any layered rule, whatever its specificity. |
| **Bootstrap 5** | `styles.important.css` | Same reason: unlayered element rules (`h1 { margin-bottom }`, `body { color }`). |
| Plain global CSS (`* { box-sizing: content-box }`, `div { line-height: 2 }`…) | `styles.important.css` | Same reason. |
| You want host typography inside pages | `styles.no-preflight.css` | No scoped Preflight. Host element styles show through. |

With the standard build, the matrix measures roughly 90 leaked properties under Tailwind v3, 150 under Bootstrap
and 330 under the hostile global sheet. With the important build it measures 0 for all of them. The diagnostic
test logs these numbers.

## The `important` build
`styles.important.css` = Tailwind utilities with `!important` (layered `!important` beats unlayered normal rules),
plus scoped Preflight, base rules and prose left **unlayered**, so `.pagekit__root h1` beats a host's `h1`.
A small hard reset makes `line-height`, `letter-spacing`, `text-transform`, `word-spacing`, `text-shadow` and
`font-style` (plus `a { font-weight }`) inherit again. The scope element pins its own inherited text styles in
every build. Use one pagekit block stylesheet per page: never load `styles.css` and `styles.important.css` together.

Known limit: rem-based sizes follow the host's `html { font-size }`. This is intentional, because it respects
user zoom and root scaling.

## Tailwind `prefix()`: not used
Scoping (`.pagekit__root …`) together with `pk-*` token names already prevents collisions in both directions. A
`prefix(pk)` would rename every utility class in our markup for no extra isolation. Hosts using Tailwind with
`theme.css` get `pk-*` utilities either way.

## Editor canvas
Puck mirrors every host stylesheet into the canvas iframe. `PageEditor canvasStyles={{ syncHostStyles: false }}`
prunes mirrored host CSS and keeps Puck's and pagekit's (`isEditorStylesheet`; you can override it with `keep`).
`stylesheets: [...]` injects page CSS you do want in the canvas. Keep the host's global CSS in its own stylesheet:
a bundle that merges host and pagekit CSS into one file can't be split apart.
