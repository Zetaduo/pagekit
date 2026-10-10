import "@fontsource/inter/400.css";
import "@fontsource/inter/600.css";
import "./host.css";
import "@pagekitjs/blocks/styles.css";
import { PageRender, resolvePage } from "@pagekitjs/render";
import { createRoot } from "react-dom/client";
import { kit, pageData } from "./fixture";

const theme = new URLSearchParams(location.search).get("theme") === "dark" ? "dark" : "light";
const page = new URLSearchParams(location.search).get("page");
const data = await resolvePage(pageData(page, theme), kit);
createRoot(document.getElementById("root")!).render(<PageRender kit={kit} data={data} />);
document.documentElement.dataset.ready = "1";
