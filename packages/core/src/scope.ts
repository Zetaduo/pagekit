/** Wrapper class every pagekit stylesheet is scoped under (roadmap §13.1). */
export const PAGEKIT_SCOPE = ".pagekit__root";
/** Class name (without the dot) for use in `className`. */
export const PAGEKIT_SCOPE_CLASS = "pagekit__root";
/** Class added to the scoped portal container (roadmap §13.5). */
export const PAGEKIT_PORTAL_CLASS = "pagekit__portal-root";

/**
 * Marker on a root config whose render outputs the `.pagekit__root` wrapper itself (e.g. `pageRoot`):
 * `PageRender` then doesn't wrap again (no nested scope on public pages).
 */
export const RENDERS_SCOPE = "pagekitRendersScope" as const;
export const rootRendersScope = (root: unknown): boolean => !!(root && typeof root === "object" && (root as Record<string, unknown>)[RENDERS_SCOPE]);
