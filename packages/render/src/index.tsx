/**
 * `@pagekitjs/render` public API.
 * @packageDocumentation
 * @module @pagekitjs/render
 */
import { Render, resolveAllData, transformProps, type Data } from "@puckeditor/core";
import { dropMissingComponents, migratePage, resolveLinks, type LinkProvider, PAGEKIT_SCOPE_CLASS, rootRendersScope, themeVars, transformAtPath, type MigrateOptions, type Theme, type Pagekit, type PageEnvelope } from "@pagekitjs/core";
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
   */
  links?: readonly LinkProvider[];
}

/**
 * Prepare page data for rendering (roadmap §10.1): pick draft/published, run Puck's `resolveAllData` with the
 * render config, then apply field `serverTransform`s. Envelopes are migrated first (`migratePage`) and unknown components dropped.
 * Framework-neutral; runs on any server runtime or in the browser. Accepts an envelope or raw Puck data.
 */
export async function resolvePage(page: PageEnvelope | Data, kit: Pagekit, opts: ResolvePageOptions = {}): Promise<Data> {
  const env = isEnvelope(page) && opts.migrate !== false ? migratePage(page, kit, typeof opts.migrate === "object" ? opts.migrate : {}) : page;
  let data = isEnvelope(env) ? pickData(env, opts.published) : env;
  if (opts.missing !== "keep") {
    const onMissing = opts.onMissing ?? ((t: string) => console.warn(`pagekit: page uses unknown component "${t}"; it is not rendered`));
    data = dropMissingComponents(data, kit.renderConfig.components, onMissing);
  }
  const resolved = await resolveAllData(data, kit.renderConfig, opts.metadata ?? {});
  const out = applyServerTransforms(resolved, kit);
  return opts.links?.length ? resolveLinks(out, opts.links) : out;
}

function isEnvelope(p: PageEnvelope | Data): p is PageEnvelope {
  return typeof (p as PageEnvelope).schemaVersion === "number" && "draft" in p;
}

function pickData(page: PageEnvelope, published: boolean | undefined): Data {
  if (published === false) return page.draft;
  if (published === true && !page.published) throw new Error(`pagekit: page "${page.id}" has no published version`);
  return page.published?.data ?? page.draft;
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
  const md = siteTheme || (tokens && !wrap) ? { ...metadata, ...(siteTheme ? { pagekitTheme: siteTheme } : {}), ...(tokens && !wrap ? { pagekitTokens: tokens } : {}) } : metadata;
  const content = <Render config={kit.renderConfig} data={data} {...(md ? { metadata: md } : {})} />;
  if (!wrap) return content;
  const vars = { ...(siteTheme ? themeVars(siteTheme, theme) : {}), ...kit.theme.tokens };
  const style = Object.keys(vars).length ? (vars as CSSProperties) : undefined;
  return (
    <div className={PAGEKIT_SCOPE_CLASS} data-pk-root="" data-theme={theme} {...(style ? { style } : {})}>
      {content}
    </div>
  );
}
