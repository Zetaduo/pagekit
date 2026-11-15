/**
 * Host adapters (issue #70). Framework-neutral: the editor and the public site each pass their own.
 * Saved pages stay pure data. Nothing here imports a router, a design system or an app.
 */
import type { ComponentType, ReactNode } from "react";
import { isSafeHref, linkProps, type LinkValue } from "./values";
import type { MediaAdapter } from "./media";
import { themeVars, type Theme, type ThemeMode } from "./theme";

export interface AdapterContext {
  /** `"draft"` in the editor, `"published"` on the public site. */
  mode: "draft" | "published";
  signal?: AbortSignal;
  metadata?: Record<string, unknown>;
}

/** Props a host link component (next/link, TanStack `<Link>`) must accept. */
export interface HostLinkProps {
  href: string;
  target?: string;
  rel?: string;
  title?: string;
  className?: string;
  children?: ReactNode;
}

/** What a block renders for one stored link value. */
export interface LinkResolution {
  href: string;
  target?: string;
  rel?: string;
  title?: string;
  /** Host navigation component. Omitted: blocks render an `<a>`. */
  Link?: ComponentType<HostLinkProps>;
}

/**
 * RENDER-TIME link resolution. Turns a stored link value into an href plus the host's link component.
 *
 * This is not {@link LinkProvider}. LinkProvider is the editor-time picker (search CMS pages, products, …).
 * LinkAdapter runs when a page is drawn, in whichever app owns the router.
 */
export interface LinkAdapter {
  resolve(value: LinkValue | null | undefined, ctx: AdapterContext): LinkResolution;
}

/**
 * Map a pagekit theme document onto the host's tokens. Reference blocks read `--pagekit-*`; a host site
 * can emit its own variables or a class instead, and supply canvas CSS for the editor iframe.
 */
export interface ThemeAdapter {
  tokens(theme: Theme, mode?: ThemeMode): Record<string, string>;
  /** Extra class on the page root (host design-system scope). */
  className?(theme: Theme, mode?: ThemeMode): string | undefined;
  /** CSS text injected into the page root (editor canvas and public render). */
  canvasStyles?(theme: Theme, mode?: ThemeMode): string | undefined;
}

/** One block's data fetch. `resolvePage` calls this when the component schema declares `data`. */
export interface DataLoadRequest {
  /** Component type, e.g. `"ProductGrid"`. */
  component: string;
  /** Binding key from the component schema (`data.key`). */
  key: string;
  props: Record<string, unknown>;
  /** Props named by `data.args`. */
  args?: Record<string, unknown>;
}

export interface DataAdapter {
  load(req: DataLoadRequest, ctx: AdapterContext): Promise<unknown>;
}

export { ACTION_TYPES, actionFieldSchema, actionValueSchema, type ActionType, type ActionValue } from "./action-schema";
import type { ActionType, ActionValue } from "./action-schema";

/** One entry in the editor's action picker. */
export interface ActionDefinition {
  type: ActionType;
  id: string;
  label: string;
  description?: string;
}

/**
 * Editor lists actions; the public site runs them. `list` is optional (the field then edits the raw value).
 * `run` is called by host renders via {@link runAction}, not by the reference blocks.
 */
export interface ActionAdapter {
  list?(ctx?: { signal?: AbortSignal }): Promise<readonly ActionDefinition[]> | readonly ActionDefinition[];
  run(action: ActionValue, ctx: AdapterContext): void | Promise<void>;
}

/** Everything a host passes once. `media` stays optional: a read-only site may have none. */
export interface PagekitAdapters {
  link: LinkAdapter;
  theme: ThemeAdapter;
  data: DataAdapter;
  action: ActionAdapter;
  /** Media library. Same contract as before; included here so a host has one object to pass. */
  media?: MediaAdapter;
}

/** Identity link: safe href from the stored value, no host component. */
export function defaultLinkAdapter(): LinkAdapter {
  return {
    resolve(value) {
      const lp = linkProps(value ?? undefined);
      const out: LinkResolution = { href: lp.href ?? "" };
      if (lp.target) out.target = lp.target;
      if (lp.rel) out.rel = lp.rel;
      if (lp.title) out.title = lp.title;
      return out;
    },
  };
}

/** pagekit's own tokens (`themeVars`). Hosts replace this to emit their design-system variables. */
export function defaultThemeAdapter(): ThemeAdapter {
  return { tokens: (theme, mode) => themeVars(theme, mode ?? "light") };
}

/** No fetch. A binding whose adapter returns `undefined` leaves the prop unset. */
export function defaultDataAdapter(): DataAdapter {
  return { async load() { return undefined; } };
}

const BUILTIN_ACTIONS: readonly ActionDefinition[] = [
  { type: "navigate", id: "navigate", label: "Navigate" },
  { type: "modal", id: "modal", label: "Open modal" },
  { type: "checkout", id: "checkout", label: "Checkout" },
  { type: "custom", id: "custom", label: "Custom" },
];

/** Names the four action kinds and does nothing when run. Hosts replace `run` (and usually `list`). */
export function defaultActionAdapter(): ActionAdapter {
  return {
    list: () => BUILTIN_ACTIONS,
    async run() { /* host implements navigation, checkout, modals */ },
  };
}

export function resolveAdapters(partial?: Partial<PagekitAdapters>): PagekitAdapters {
  return {
    link: partial?.link ?? defaultLinkAdapter(),
    theme: partial?.theme ?? defaultThemeAdapter(),
    data: partial?.data ?? defaultDataAdapter(),
    action: partial?.action ?? defaultActionAdapter(),
    ...(partial?.media ? { media: partial.media } : {}),
  };
}

/** Per-key override. A host can replace `link` without restating `theme`. */
export function mergeAdapters(base: PagekitAdapters, over?: Partial<PagekitAdapters>): PagekitAdapters {
  if (!over) return base;
  return {
    link: over.link ?? base.link,
    theme: over.theme ?? base.theme,
    data: over.data ?? base.data,
    action: over.action ?? base.action,
    ...(over.media || base.media ? { media: over.media ?? base.media } : {}),
  };
}

/**
 * Replace an unsafe href (`javascript:`, `data:`, …) with `#`, matching `linkProps`.
 * Reference blocks and {@link resolveLink} apply this after a host adapter returns, so a buggy
 * adapter cannot put an unsafe URL on an `<a>` or a host link component.
 */
export function safeLinkResolution(resolution: LinkResolution): LinkResolution {
  const href = typeof resolution.href === "string" ? resolution.href : "";
  if (href && isSafeHref(href)) return { ...resolution, href };
  return { ...resolution, href: href ? "#" : "" };
}

export function resolveLink(value: LinkValue | null | undefined, adapters: PagekitAdapters, ctx?: Partial<AdapterContext>): LinkResolution {
  return safeLinkResolution(adapters.link.resolve(value, { mode: ctx?.mode ?? "published", ...ctx }));
}

export async function runAction(action: ActionValue | null | undefined, adapters: PagekitAdapters, ctx?: Partial<AdapterContext>): Promise<void> {
  if (!action) return;
  await adapters.action.run(action, { mode: ctx?.mode ?? "published", ...ctx });
}
