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
