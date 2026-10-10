import { PageRender, resolvePage } from "@pagekitjs/render";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { renderKit } from "@/lib/render-kit";
import { getStorage } from "@/lib/server";

// Public pages: a Server Component rendering the PUBLISHED snapshot ("/" = slug "home"). No client JS for content.
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug?: string[] }> };
const slugOf = async (p: Props) => (await p.params).slug?.map(decodeURIComponent).join("/") || "home";

export async function generateMetadata(props: Props): Promise<Metadata> {
  const page = await (await getStorage()).getBySlug(await slugOf(props), { published: true });
  const meta = page?.published?.meta;
  return meta ? { title: meta.title, ...(typeof meta.description === "string" ? { description: meta.description } : {}) } : {};
}

export default async function PublicPage(props: Props) {
  const storage = await getStorage();
  const page = await storage.getBySlug(await slugOf(props), { published: true });
  if (!page?.published) notFound();
  const [data, site] = await Promise.all([resolvePage(page, renderKit, { published: true }), storage.getTheme?.()]);
  return <PageRender kit={renderKit} data={data} siteTheme={site?.theme ?? null} />;
}
