---
"@pagekitjs/fields": minor
"@pagekitjs/editor": minor
"@pagekitjs/core": minor
"@pagekitjs/persistence": patch
---

Media modal: image fields open a media library (Library with search, load more and a details pane for alt text and focal point; Upload with per-file progress and cancel; From link; custom tabs via `mediaSources`) when a `MediaAdapter` is available (`PageEditor media` or `transport.media`). `useMediaPicker()` and `MediaSourcesProvider` are exported; the media contract types now live in `@pagekitjs/core`. The modal is a lazy chunk. `Modal` no longer re-traps focus on every render when given an inline `onClose`.
