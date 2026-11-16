import { previewOriginOf } from "@pagekitjs/core";

/**
 * Origin the preview page will accept live editor messages from.
 * Requires `PAGEKIT_EDITOR_ORIGIN`. A query value is honored only when it is that same origin.
 * A missing query still uses the configured origin: `subscribePreview` ignores a top-level tab.
 */
export function liveEditorOrigin(query: string | undefined, configured: string | undefined): string | null {
  const expected = configured ? previewOriginOf(configured) : null;
  if (!expected) return null;
  if (!query) return expected;
  return previewOriginOf(query) === expected ? expected : null;
}
