"use client";
import type { Data, SchemaDocument, Theme } from "@pagekitjs/core";
import { subscribePreview } from "@pagekitjs/core";
import { PageRender, resolvePage } from "@pagekitjs/render";
import { useEffect, useMemo, useState } from "react";
import { nextAdapters } from "@/lib/next-adapters";
import { buildSiteKit } from "@/lib/site-kit";

/** First paint is the saved draft. Later messages replace it with the editor's unsaved state. */
export function LivePreview({
  initial,
  schema,
  editorOrigin,
  theme,
}: {
  initial: Data;
  schema: SchemaDocument | null;
  editorOrigin: string | null;
  theme: Theme | null;
}) {
  const kit = useMemo(() => buildSiteKit(schema, nextAdapters), [schema]);
  const [data, setData] = useState(initial);
  useEffect(() => {
    if (!editorOrigin) return;
    return subscribePreview({
      origin: editorOrigin,
      onPage: (page) => {
        void resolvePage(page.data, kit, { published: false }).then(setData).catch(() => {});
      },
    });
  }, [editorOrigin, kit]);
  return <PageRender kit={kit} data={data} siteTheme={theme} />;
}
