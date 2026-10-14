# pagekit roadmap: v0.0.2

Status: **planning**, with no feature code yet. Every item has a GitHub issue under the milestone
[`v0.0.2`](https://github.com/Zetaduo/pagekit/milestone/1). Issues hold the full context, options, acceptance
criteria and estimates; this page is the overview and the order of work.

## 0. Blocker for the first publish (v0.0.1)
| # | Item | Estimate |
|---|---|---|
| [#14](https://github.com/Zetaduo/pagekit/issues/14) | **Rename npm packages.** Done in [#39](https://github.com/Zetaduo/pagekit/pull/39): every package is now `@pagekitjs/*` (the `pagekitjs` npm org exists), the umbrella is `@pagekitjs/kit`, `create-pagekit` stays unscoped and the CLI bin stays `pagekit`. The `@pagekit` scope was taken. | done |

### npm availability (checked 2026-10-10 via `registry.npmjs.org/-/org/<scope>/package` and package 404s)
| Name | Status |
|---|---|
| `@pagekit` | taken (scope exists) |
| `@zetaduo`, `@pagekitjs`, `@pagekit-ui`, `@usepagekit`, `@pagekithq` | free |
| `pagekit` (unscoped) | no package, but probably blocked by the punctuation-similarity rule (`page-kit` exists) |
| `create-pagekit`, `pagekit-cli`, `pagekitjs` | free |

Collision risk: `@arovi/pagekit-*` (a "Pagekit content API" client) and the PHP Pagekit CMS share the brand name.

## 1. Editor UX
| # | Item | Depends on | Estimate |
|---|---|---|---|
| [#18](https://github.com/Zetaduo/pagekit/issues/18) | Preview toggle: icon only (eye / eye-off) | none | 0.25 d |
| [#19](https://github.com/Zetaduo/pagekit/issues/19) | Persisted UI state store (categories, sidebars, tabs, view modes) | none | 1–1.5 d |
| [#15](https://github.com/Zetaduo/pagekit/issues/15) | Insert panel list/grid toggle + styled scrollbar | #19 | 1.5–2 d (+1 d thumbnails) |
| [#24](https://github.com/Zetaduo/pagekit/issues/24) | Collision-aware popovers (select flips up); recommend `@floating-ui/react-dom` | none | 0.5–1 d |
| [#16](https://github.com/Zetaduo/pagekit/issues/16) | Selected-block chrome (solid outline, label tab, top-center toolbar, move handle), following the Dribbble reference | none | 2–3 d |
| [#17](https://github.com/Zetaduo/pagekit/issues/17) | Context menu on blocks and empty slots | #24 | 3 d |

## 2. Fields
| # | Item | Depends on | Estimate |
|---|---|---|---|
| [#20](https://github.com/Zetaduo/pagekit/issues/20) | **Epic: media library modal + `MediaAdapter`** | | 5–7 d |
| ↳ [#21](https://github.com/Zetaduo/pagekit/issues/21) | MediaAdapter contract, reference adapters (memory, localStorage, HTTP, presigned), contract tests | none | 2 d |
| ↳ [#22](https://github.com/Zetaduo/pagekit/issues/22) | Media modal UI (library, upload with progress, from link, alt/focal) | #21 | 2–3 d |
| ↳ [#23](https://github.com/Zetaduo/pagekit/issues/23) | Switch image fields to the modal; deprecate `uploadAsset` | #21, #22 | 1–2 d |
| [#36](https://github.com/Zetaduo/pagekit/issues/36) | Link providers (host CMS categorized links + manual URL) | none | 2–3 d |
| [#29](https://github.com/Zetaduo/pagekit/issues/29) | Rich-text field. Recommendation: **Tiptap 3**, already a Puck dependency; JSON storage, static server render | #22 (images), #36 (links) | 4–5 d |
| [#25](https://github.com/Zetaduo/pagekit/issues/25) | Fields redesign toward a visual-editor inspector (spec first, then implementation). Direction updated, see below | #24 | 1 d spec + 4–6 d |

### #25 direction (updated by Steve; supersedes the Magicweb notes)
The primary references are Steve's dark inspector (`docs/design/inspiration/fields-v2/01-steve-reference-dark-inspector.png`) and the SlothUI page builder (`docs/design/inspiration/fields-v2/02-slothui-page-builder.jpg`). Magicweb is only a loose field reference: **don't** adopt its black tab bar or its white sections.
- Collapsible caret sections (Selector, Size, Layout, Spacing, Text, Position, Effects) and a block title row with a ⋯ menu.
- Compact label-left rows and paired inputs (X/Y, W/H, Min/Max W) with small muted labels.
- Icon segmented controls (alignment, overflow) and a text segmented control for Display (Block/Flex/Grid/None) with a filled active cell.
- A new nested box-model spacing editor (dashed margin box around a solid padding box, values on every side, `Auto`, a center link toggle). It **replaces** the current spacing field.
- Selector/token chips with a dropdown, and "+" add rows for effects (shadows, transitions, transforms, filters, backdrop filters).
- Dark and light variants, a violet accent (about `#6E4BF5`, to be sampled), small muted labels.
- Toggles, sliders and spacing are **redesigned** to match. The v0.0.1 versions aren't kept.

## 3. Blocks and motion
| # | Item | Depends on | Estimate |
|---|---|---|---|
| [#26](https://github.com/Zetaduo/pagekit/issues/26) | **Epic: motion.dev animations.** CSS scroll-driven first (0 kB), motion.dev islands only for gestures, reduced motion respected | | 5–8 d |
| ↳ [#27](https://github.com/Zetaduo/pagekit/issues/27) | `animation` field + runtime (SSR-safe, budgets) | none | 3–4 d |
| ↳ [#28](https://github.com/Zetaduo/pagekit/issues/28) | Upgraded blocks (parallax hero, stagger, marquee, count-up, carousel) | #27 | 3–4 d |

## 4. AI
| # | Item | Depends on | Estimate |
|---|---|---|---|
| [#30](https://github.com/Zetaduo/pagekit/issues/30) | **Epic: `@pagekit/ai`.** Browser panel plus a self-hosted router; independent of Puck's AI plugin | #14, #20 | 12–18 d |
| ↳ [#35](https://github.com/Zetaduo/pagekit/issues/35) | Evaluate Effect. Recommendation: **Effect in the router server** (as OpenCode does: services and layers, scopes, fibers, OTel, with the AI SDK for providers and the official MCP SDK); **plain TS + zod in the browser package and the protocol**; 1-day spike plus an ADR | none | 1–1.5 d |
| ↳ [#32](https://github.com/Zetaduo/pagekit/issues/32) | Router protocol `pagekit-ai/1` (SSE events, client-side page tools) + reference server | #35 | 3–4 d |
| ↳ [#31](https://github.com/Zetaduo/pagekit/issues/31) | Assistant panel UI (references, context chips, diff/apply via `diffPages`) | #32 (can start against a mock) | 4–5 d |
| ↳ [#33](https://github.com/Zetaduo/pagekit/issues/33) | Skills (SKILL.md format, registry, built-ins) | #32 | 2–3 d |
| ↳ [#34](https://github.com/Zetaduo/pagekit/issues/34) | MCP client hub (Figma / Google Stitch later) | #32 | 2–3 d |

## Backlog (not in v0.0.2)
- [#37](https://github.com/Zetaduo/pagekit/issues/37): what happens to the primary blocks when the host uses a CSS framework other than Tailwind. Labelled `later`, not researched.

## Suggested order
1. #14 (unblocks publishing), then the small wins #18, #19 and #24.
2. #15, #16 and #17 in parallel with #21 → #22 → #23.
3. #36, then #29. #25 runs as a spec review with Steve while that happens.
4. #27 → #28.
5. AI: #35 (decision) → #32 → #31, #33 and #34.

Total: roughly 45–65 developer-days (1 dev). The AI and motion epics can slip to v0.0.3 without blocking anything else.

## Notes on research
- **Design references:** the Dribbble upload in #16 was downloaded and described. The Magicweb Dribbble shot in #25 couldn't be fetched (bot check). Steve has since given the fields-v2 references, which supersede it (see the #25 direction above).
- **Sizes and licenses** for the rich-text bases are in #29. The motion.dev bundle strategy is in #26.
