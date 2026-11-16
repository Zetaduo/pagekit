import { createFileRoute } from "@tanstack/react-router";
import { Editor } from "../editor/editor";

export const Route = createFileRoute("/pages/$id")({
  ssr: false,
  component: EditorPage,
});

function EditorPage() {
  const { id } = Route.useParams();
  return <Editor pageId={id} />;
}
