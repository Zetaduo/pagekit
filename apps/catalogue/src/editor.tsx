import "@fontsource/inter/400.css";
import "@fontsource/inter/600.css";
import "./host.css";
import "@puckeditor/core/puck.css";
import "@pagekitjs/editor/styles.css";
import "@pagekitjs/fields/styles.css";
import "@pagekitjs/blocks/styles.css";
import { PageEditor } from "@pagekitjs/editor";
import { createRoot } from "react-dom/client";
import { kit, pageData } from "./fixture";

const q = new URLSearchParams(location.search);
// ?hostcss=global adds a separate hostile host stylesheet; ?sync=0 keeps it out of the canvas (Phase 7).
if (q.get("hostcss")) document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: `/hosts/${q.get("hostcss")}.css` }));
createRoot(document.getElementById("root")!).render(
  <PageEditor kit={kit} initialData={pageData(q.get("page"))} {...(q.get("sync") === "0" ? { canvasStyles: { syncHostStyles: false } } : {})} />,
);
