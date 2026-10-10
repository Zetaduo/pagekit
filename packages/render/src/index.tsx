import { Render, resolveAllData, type Data } from "@puckeditor/core";
import { PAGEKIT_SCOPE_CLASS, type Pagekit, type PageEnvelope } from "@pagekit/core";
import type { ReactElement } from "react";

/** Resolve dynamic data for a page. Migrations land in a later phase. */
export async function resolvePage(page: PageEnvelope, kit: Pagekit, opts: { metadata?: Record<string, unknown>; published?: boolean } = {}): Promise<Data> {
  const data = opts.published && page.published ? page.published.data : page.draft;
  return resolveAllData(data, kit.renderConfig, opts.metadata ?? {});
}

export interface PageRenderProps {
  kit: Pagekit;
  data: Data;
  theme?: "light" | "dark";
  metadata?: Record<string, unknown>;
}

/** Renders a page inside the `.pagekit__root` wrapper so scoped CSS applies (roadmap §13.4). */
export function PageRender({ kit, data, theme = "light", metadata }: PageRenderProps): ReactElement {
  return (
    <div className={PAGEKIT_SCOPE_CLASS} data-pk-root="" data-theme={theme}>
      <Render config={kit.renderConfig} data={data} {...(metadata ? { metadata } : {})} />
    </div>
  );
}
