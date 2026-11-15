/**
 * `@pagekitjs/render` public API.
 * @packageDocumentation
 * @module @pagekitjs/render
 */
import { Render, resolveAllData, transformProps, type Data } from "@puckeditor/core";
import { dropMissingComponents, mergeAdapters, migratePage, resolveLinks, type LinkProvider, type PagekitAdapters, PAGEKIT_SCOPE_CLASS, rootRendersScope, transformAtPath, type MigrateOptions, type Theme, type Pagekit, type PageEnvelope } from "@pagekitjs/core";
import type { CSSProperties, ReactElement } from "react";

export interface ResolvePageOptions {
  metadata?: Record<string, unknown>;
  /** Use the published snapshot instead of the draft. Defaults to true when one exists. */
  published?: boolean;
  /**
   * Unknown component types (a block was removed): `"drop"` (default, production) removes them; `"keep"` leaves
   * them for a host-side placeholder. `onMissing` is called once per type (logging).
   */
  missing?: "drop" | "keep";
  onMissing?: (type: string) => void;
  /** Envelopes are migrated on read (`migratePage`) unless false. */
  migrate?: boolean | MigrateOptions;
  /**
   * Link providers (#36): link values with a `ref` get a fresh `href` from their provider's `resolve` (renamed
   * slugs). Providers without `resolve` are ignored; failures keep the stored href.
   * This is the editor-time provider's render refresh. Host navigation components belong on `adapters.link`.
   */
  links?: readonly LinkProvider[];
  /** Overrides `kit.adapters` for this resolve (draft fetches, a request-scoped signal, …). */
  adapters?: Partial<PagekitAdapters>;
  /**
   * `"draft"` in the editor, `"published"` on the public site.
   * Default matches the snapshot actually rendered: draft when `published` is false or the envelope has no published version.
   */
  mode?: "draft" | "published";
  /** Forwarded to `DataAdapter.load` as `ctx.signal`. */
  signal?: AbortSignal;
}

/**
 * Prepare page data for rendering (roadmap §10.1): pick draft/published, run Puck's `resolveAllData` with the
 * render config, then apply field `serverTransform`s. Envelopes are migrated first (`migratePage`) and unknown components dropped.
 * Framework-neutral; runs on any server runtime or in the browser. Accepts an envelope or raw Puck data.
 */
export async function resolvePage(page: PageEnvelope | Data, kit: Pagekit, opts: ResolvePageOptions = {}): Promise<Data> {
  const env = isEnvelope(page) && opts.migrate !== false ? migratePage(page, kit, typeof opts.migrate === "object" ? opts.migrate : {}) : page;
  const picked = isEnvelope(env) ? pickSnapshot(env, opts.published) : { data: env, mode: opts.published === false ? "draft" as const : "published" as const };
  let data = picked.data;
  if (opts.missing !== "keep") {
    const onMissing = opts.onMissing ?? ((t: string) => console.warn(`pagekit: page uses unknown component "${t}"; it is not rendered`));
    data = dropMissingComponents(data, kit.renderConfig.components, onMissing);
  }
  const adapters = opts.adapters ? mergeAdapters(kit.adapters, opts.adapters) : mergeAdapters(kit.adapters, opts.metadata?.pagekitAdapters as Partial<PagekitAdapters> | undefined);
  const mode = opts.mode ?? picked.mode;
  const metadata = {
    ...(opts.metadata ?? {}),
    pagekitAdapters: adapters,
    pagekitMode: mode,
    ...(opts.signal ? { pagekitSignal: opts.signal } : {}),
  };
  const resolved = await resolveAllData(data, kit.renderConfig, metadata);
  const out = applyServerTransforms(resolved, kit);
  return opts.links?.length ? resolveLinks(out, opts.links) : out;
}

function isEnvelope(p: PageEnvelope | Data): p is PageEnvelope {
  return typeof (p as PageEnvelope).schemaVersion === "number" && "draft" in p;
}

function pickSnapshot(page: PageEnvelope, published: boolean | undefined): { data: Data; mode: "draft" | "published" } {
  if (published === false) return { data: page.draft, mode: "draft" };
  if (published === true) {
    if (!page.published) throw new Error(`pagekit: page "${page.id}" has no published version`);
    return { data: page.published.data, mode: "published" };
  }
  if (page.published) return { data: page.published.data, mode: "published" };
  return { data: page.draft, mode: "draft" };
}

/* eslint-disable @typescript-eslint/no-explicit-any -- prop maps are dynamic */
export function applyServerTransforms(data: Data, kit: Pagekit): Data {
  const entries = Object.entries(kit.serverTransforms);
  if (!entries.length) return data;
  const transforms = Object.fromEntries(
    entries.map(([component, props]) => [
      component,
      (p: Record<string, any>) => {
        let next = p;
        for (const [path, fn] of Object.entries(props)) next = transformAtPath(next, path, fn);
        return next === p ? { ...p } : next;
      },
    ]),
  );
  return transformProps(data, transforms as any, kit.renderConfig) as Data;
}

export interface PageRenderProps {
  kit: Pagekit;
  /** Resolved data (from `resolvePage`) or raw Puck data. */
  data: Data;
  theme?: "light" | "dark";
  metadata?: Record<string, unknown>;
  /** Site theme from the theme builder (`Storage.getTheme`): applied as `--pagekit-*` variables. */
  siteTheme?: Theme | null;
  /** Wrap output in `.pagekit__root`. Default: only when the kit's root doesn't render it (roots marked with `RENDERS_SCOPE`, like `pageRoot`). */
  wrap?: boolean;
}

/** Renders a page inside the `.pagekit__root` wrapper so scoped CSS applies (roadmap §13.4). RSC-safe. */
export function PageRender({ kit, data, theme = "light", metadata, wrap, siteTheme }: PageRenderProps): ReactElement {
  const scoped = rootRendersScope(kit.renderConfig.root);
  wrap ??= !scoped;
  const tokens = Object.keys(kit.theme.tokens).length ? kit.theme.tokens : undefined;
  const adapters = mergeAdapters(kit.adapters, metadata?.pagekitAdapters as Partial<PagekitAdapters> | undefined);
  const md = {
    ...metadata,
    pagekitAdapters: adapters,
    pagekitMode: "published" as const,
    ...(siteTheme ? { pagekitTheme: siteTheme } : {}),
    ...(tokens && !wrap ? { pagekitTokens: tokens } : {}),
  };
  const content = <Render config={kit.renderConfig} data={data} metadata={md} />;
  if (!wrap) return content;
  const vars = { ...(siteTheme ? adapters.theme.tokens(siteTheme, theme) : {}), ...kit.theme.tokens };
  const adapterClass = siteTheme ? adapters.theme.className?.(siteTheme, theme) : undefined;
  const canvasCss = siteTheme ? safeCanvasCss(adapters.theme.canvasStyles?.(siteTheme, theme)) : undefined;
  const style = Object.keys(vars).length ? (vars as CSSProperties) : undefined;
  return (
    <div className={[PAGEKIT_SCOPE_CLASS, adapterClass].filter(Boolean).join(" ")} data-pk-root="" data-theme={theme} {...(style ? { style } : {})}>
      {canvasCss ? <style data-pk-canvas-theme="">{canvasCss}</style> : null}
      {content}
    </div>
  );
}

function safeCanvasCss(css: string | undefined): string | undefined {
  if (!css) return undefined;
  return css.replace(/<\/style/gi, "");
}
