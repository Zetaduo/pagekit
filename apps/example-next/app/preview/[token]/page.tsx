import "@pagekitjs/blocks/styles.css";
import { resolvePage } from "@pagekitjs/render";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { apiBase, getSiteKit, loadPreview, loadTheme, previewEditorOrigin } from "@/lib/content";
import { fetchSchema } from "@pagekitjs/persistence";
import { LivePreview } from "./live-preview";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }>; searchParams: Promise<{ editor?: string }> };

export const metadata: Metadata = { title: "Preview", robots: { index: false, follow: false } };

export default async function PreviewPage({ params, searchParams }: Props) {
  const { token } = await params;
  const query = await searchParams;
  const preview = await loadPreview(token);
  if (!preview) notFound();
  const kit = await getSiteKit();
  const data = await resolvePage(preview, kit, { published: false });
  const base = apiBase();
  const [schema, theme] = await Promise.all([
    base ? fetchSchema({ baseUrl: base }) : Promise.resolve(null),
    loadTheme(),
  ]);
  return <LivePreview initial={data} schema={schema} editorOrigin={previewEditorOrigin(query.editor)} theme={theme} />;
}
