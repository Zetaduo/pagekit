---
"@pagekitjs/editor": minor
---

Persisted editor UI state on nanostores: the left panel, left and inspector tabs, collapsed Insert categories and Theme sections survive reloads. `PageEditor uiState={{ id, storage, initial, onChange }}` namespaces, swaps or disables (`storage: null`) the storage; `useUiState` is exported for custom panels.
