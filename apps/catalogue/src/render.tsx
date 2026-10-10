import "@fontsource/inter/400.css";
import "@fontsource/inter/600.css";
import "./host.css";
import "@pagekit/blocks/styles.css";
import { PageRender, resolvePage } from "@pagekit/render";
import { createRoot } from "react-dom/client";
import { kit, pageData } from "./fixture";

const theme = new URLSearchParams(location.search).get("theme") === "dark" ? "dark" : "light";
const page = new URLSearchParams(location.search).get("page");
const data = await resolvePage(pageData(page, theme), kit);
// The pageRoot preset renders .pagekit__root itself, so PageRender does not wrap again.
createRoot(document.getElementById("root")!).render(<PageRender kit={kit} data={data} wrap={false} />);
document.documentElement.dataset.ready = "1";
