import { PageRender, resolvePage } from "@pagekitjs/render";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSiteKit, loadPublished } from "@/lib/content";

// Public pages. With PAGEKIT_API_URL this is the remote admin API; otherwise this app's own storage.
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug?: string[] }> };
const slugOf = async (p: Props) => (await p.params).slug?.map(decodeURIComponent).join("/") || "home";

export async function generateMetadata(props: Props): Promise<Metadata> {
  const loaded = await loadPublished(await slugOf(props));
  return loaded ? { title: loaded.title, ...(loaded.description ? { description: loaded.description } : {}) } : {};
}

export default async function PublicPage(props: Props) {
  const loaded = await loadPublished(await slugOf(props));
  if (!loaded) notFound();
  const kit = await getSiteKit();
  const data = await resolvePage(loaded.page, kit, { published: true });
  return <PageRender kit={kit} data={data} siteTheme={loaded.theme} />;
}
