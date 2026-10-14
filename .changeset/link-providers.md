---
"@pagekitjs/core": minor
"@pagekitjs/fields": minor
"@pagekitjs/editor": minor
"@pagekitjs/render": minor
---

Link providers (#36): a framework-free `LinkProvider` API (`search` with query, cursor and `AbortSignal`; optional `resolve`) so a host CMS can offer categorised link sources (pages, posts, products…). The link field's picker shows a tab per provider, debounced async search, grouped results and Load more, and manual URL entry still works. `PageEditor linkProviders` registers providers; a built-in `pagesLinkProvider` wraps `transport.listPages`; the field option `providers` restricts and orders them. Link values gain an optional `ref` (`{ provider, id }`); `href` stays the rendered source of truth, and existing values are unchanged. `resolveLinks(tree, providers)` and `resolvePage(..., { links })` refresh hrefs from `resolve` at render or publish time (renamed slugs). Unsafe hrefs from providers are never offered or applied.
