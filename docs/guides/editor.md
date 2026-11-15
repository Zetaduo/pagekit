# Editor guide

## Persisted UI state
The editor remembers its own layout between visits: whether the left panel is open, the active left tab
(Insert, Layers, Theme or your own tabs), the inspector tab, collapsed Insert categories and collapsed Theme
sections. It never stores page data, the selection or scroll positions.

State lives in one small JSON blob per editor, `pagekit:ui:<id>` in `localStorage`, shaped
`{ "v": 1, "s": { … } }`. Unknown versions, corrupt JSON and values of the wrong type are ignored, so a
stale entry can only fall back to the defaults. It's built on [nanostores](https://github.com/nanostores/nanostores).

```tsx
// Two editors on one origin: give each its own namespace.
<PageEditor kit={kit} uiState={{ id: "landing-pages" }} />

// Turn persistence off (memory only).
<PageEditor kit={kit} uiState={{ storage: null }} />

// Your own backend: anything with getItem/setItem (sessionStorage, a per-user server cache…).
<PageEditor kit={kit} uiState={{ storage: sessionStorage, onChange: (s) => saveUserPrefs(s) }} />
```

`uiState.initial` seeds values below anything already stored. On the server there is no storage, so
rendering stays deterministic (SSR-safe) and the stored values apply on the client.

Custom panels can use the same store:

```tsx
import { useUiState } from "@pagekitjs/editor";

function MyPanel() {
  const [expanded, setExpanded] = useUiState("myPanel.expanded", false);
  // …
}
```

## Canvas context menu

Right-click a block in the canvas (or select it and press `Shift+F10` or the Menu key) for block actions:
**Select parent, Duplicate, Copy, Paste after, Paste properties, Insert before…, Insert after…, Move up, Move down, Delete**.
Right-click an empty drop area (a slot, a column, the page) for **Insert block here…** and **Paste here**.
The insert entries open a searchable block picker filtered by the slot's `allow`/`disallow`.

- Every action is a Puck dispatch, so undo/redo works and each action is one history entry. Puck `permissions`
  (and `PageEditor permissions`) disable entries: `duplicate`, `delete`, `insert`, `drag` (move), `edit` (paste properties).
- Copy uses an in-memory clipboard shared by every editor in the browser tab, so you can copy on one page and paste
  on another. Pasted blocks (and their nested slot children) get new ids. The JSON is also written to the system
  clipboard when the browser allows it.
- The menu works inside the canvas iframe and renders into the scoped portal (`.pagekit__portal-root`) using the
  shared collision-aware `Popover`. Keyboard: arrows, Home/End, typeahead, Enter, Escape. Puck inline text fields keep
  the block menu unless text is selected in them; form controls keep the browser menu.

Add, remove or reorder entries with `contextMenu` (it receives the defaults), or turn the menu off with `false`:

```tsx
<PageEditor
  kit={kit}
  contextMenu={(ctx, defaults) =>
    ctx.kind === "block"
      ? [...defaults, "separator", { id: "ai-rewrite", label: "Rewrite with AI", onSelect: () => rewrite(ctx.item!) }]
      : defaults
  }
/>
```

`ctx` has `kind` (`"block"` or `"zone"`), `zone`, `index`, `item` (blocks), `puck` (Puck's API: `dispatch`,
`getItemById`, …) and `close()`. Entries are `{ id, label, onSelect, disabled?, danger?, shortcut?, icon?, keepOpen? }` or `"separator"`.
Labels come from the `pagekit.menu.*` dictionary keys.

## Host preview

`<PageEditor preview={{ src: "https://site.example/preview?token=…" }}>` draws the canvas as that page and posts the draft as you edit. The URL must be absolute http(s), and messages go only to its origin. Leave `preview` off to keep the in-editor canvas, including drag-and-drop. The blocks panel and inspector work either way. The preview toggle still hides the panels. `layout="puck"` ignores `preview`. See [Draft preview](preview.md).

## Host adapters

`<PageEditor adapters>` merges over `kit.adapters` and is how the editor reaches host concerns without importing the public site: render-time links, theme tokens, the media library, block data fetches (draft mode) and the action picker. Field inputs read them as `ctx.adapters`. `linkProviders` is separate — that is the link field picker, not `LinkAdapter`. See [Headless runtime](headless.md) and [Adapters](../reference/adapters.md).

```tsx
<PageEditor
  kit={kit}
  transport={transport}
  pageId={id}
  onExit={() => router.navigate({ to: "/" })}
  linkProviders={[products]}
  adapters={{ link: myLinkAdapter, data: myDataAdapter }}
/>
```
