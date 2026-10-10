import "@pagekitjs/kit/styles.css";
import { PageRender } from "@pagekitjs/kit/render";
import { createRoot } from "react-dom/client";
import { kit, transport } from "./kit";

// The public page: renders the PUBLISHED snapshot only.
const id = new URLSearchParams(location.search).get("page") ?? "home";
const page = await transport.load(id).catch(() => null);
const root = createRoot(document.getElementById("root")!);
root.render(page?.published ? <PageRender kit={kit} data={page.published.data} /> : <p style={{ padding: 24 }}>Not published yet. <a href={`/?page=${id}`}>Open the editor</a></p>);
