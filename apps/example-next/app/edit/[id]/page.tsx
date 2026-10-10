import { editorToken } from "@/lib/server";
import { Editor } from "./editor";

export const dynamic = "force-dynamic";

export default async function EditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ debounce?: string }> }) {
  const { id } = await params;
  const { debounce } = await searchParams;
  // Demo only: a real host authenticates the editor with its session, not a token handed to the client.
  return <Editor pageId={decodeURIComponent(id)} token={editorToken()} debounceMs={Number(debounce ?? 800)} />;
}
