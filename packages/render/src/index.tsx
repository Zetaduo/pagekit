import { Render, resolveAllData, transformProps, type Data } from "@puckeditor/core";
import { PAGEKIT_SCOPE_CLASS, type Pagekit, type PageEnvelope } from "@pagekit/core";
import type { CSSProperties, ReactElement } from "react";

export interface ResolvePageOptions {
  metadata?: Record<string, unknown>;
  /** Use the published snapshot instead of the draft. Defaults to true when one exists. */
  published?: boolean;
}

/**
 * Prepare page data for rendering (roadmap §10.1): pick draft/published, run Puck's `resolveAllData` with the
 * render config, then apply field `serverTransform`s. Migrations are added in Phase 6.
 * Framework-neutral; runs on any server runtime or in the browser. Accepts an envelope or raw Puck data.
 */
export async function resolvePage(page: PageEnvelope | Data, kit: Pagekit, opts: ResolvePageOptions = {}): Promise<Data> {
  const data = isEnvelope(page) ? pickData(page, opts.published) : page;
  const resolved = await resolveAllData(data, kit.renderConfig, opts.metadata ?? {});
  return applyServerTransforms(resolved, kit);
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
        const next = { ...p };
        for (const [prop, fn] of Object.entries(props)) if (prop in next && next[prop] !== undefined) next[prop] = fn(next[prop]);
        return next;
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
  /** Wrap output in `.pagekit__root` (default). Disable only if your root component renders the wrapper itself. */
  wrap?: boolean;
}

/** Renders a page inside the `.pagekit__root` wrapper so scoped CSS applies (roadmap §13.4). RSC-safe. */
export function PageRender({ kit, data, theme = "light", metadata, wrap = true }: PageRenderProps): ReactElement {
  const content = <Render config={kit.renderConfig} data={data} {...(metadata ? { metadata } : {})} />;
  if (!wrap) return content;
  const style = Object.keys(kit.theme.tokens).length ? (kit.theme.tokens as CSSProperties) : undefined;
  return (
    <div className={PAGEKIT_SCOPE_CLASS} data-pk-root="" data-theme={theme} {...(style ? { style } : {})}>
      {content}
    </div>
  );
}
