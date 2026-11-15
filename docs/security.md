# Security review (Phase 7)

Scope: render path (blocks, `PageRender`), editor, persistence handler, theme, assets. No high-severity findings are open.

| Area | Finding | Status |
|---|---|---|
| Links | `Button` passed `href` straight to `<a>` / the host `Link`, so `javascript:` relied on React 19's URL blocking only. A custom `LinkAdapter` could return the same URL. | **Fixed:** every link goes through `linkProps` (`isSafeHref`: http(s), mailto, tel, `/`, `#`; anything else becomes `#`) with `noopener noreferrer` on new tabs. `resolveLink` and `resolveHostLink` apply the same clamp to adapter results. |
| Form | `Form.action` wasn't checked (`javascript:` form action). | **Fixed:** unsafe actions are dropped, so the form falls back to the JS handler only. |
| Raw HTML | `createEmbedBlock` is opt-in and **requires** a host sanitizer. FAQ JSON-LD escapes `<`. Rich text is rendered by Puck, with no `dangerouslySetInnerHTML` in blocks. | OK |
| CSS injection | Page `tokens` accept only `--pagekit-*` names, with values free of `;{}`. Theme stacks and shadows are regex-limited (no `;{}<>`) and colours are `#rrggbb`. Inline styles go through React (no string CSS). | OK |
| Theme / page writes | `PUT /theme` is validated with `ThemeSchema`. Page saves are validated against the kit's field schemas (`kit` option) and limited by the body size (`maxBodyBytes`, 5 MB). | OK |
| AuthZ | The handler fails closed: it won't construct without `authorize` unless `allowAnonymous`. `view` covers only published snapshots and the theme. Optimistic revisions stop lost updates. | OK; see `guides/permissions.md` |
| Uploads | `inlineAssetStore` checks type and size (`validateAsset`). It's demo-only; production stores belong to the host. SVG uploads are served as `<img>`, which doesn't execute scripts. | OK (document: serve user uploads from a separate origin) |
| Editor canvas | The block error boundary contains render exceptions. `syncHostStyles: false` keeps host CSS out of the canvas. | OK |
| Dependencies | No runtime network calls from packages. Icons are bundled (lucide). | OK |

Residual risks, owned by hosts: `Link`/`Image` components injected through metadata, custom field types and custom
blocks, CSRF strategy for cookie auth, and a CSP that allows the editor iframe (`frame-src 'self'`).
