import "@puckeditor/core/puck.css";
import "@pagekitjs/kit/editor.css";
import "@pagekitjs/kit/fields.css";
import "@pagekitjs/kit/styles.css";
import { PageEditor } from "@pagekitjs/kit/editor";
import { createRoot } from "react-dom/client";
import { kit, transport } from "./kit";

const pageId = new URLSearchParams(location.search).get("page") ?? "home";
createRoot(document.getElementById("root")!).render(
  <PageEditor kit={kit} transport={transport} pageId={pageId} onExit={() => location.assign(`/view.html?page=${pageId}`)} />,
);
