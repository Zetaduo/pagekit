// CSS host matrix (Phase 7): ?host=none|tw3|tw4|bootstrap|global & css=standard|important|no-preflight|off
// & order=host-first|host-last. Renders the host fragment (outside pagekit) + the catalogue page (inside).
import "@fontsource/inter/400.css";
import "@fontsource/inter/600.css";
import standard from "@pagekit/blocks/styles.css?url";
import important from "@pagekit/blocks/styles.important.css?url";
import noPreflight from "@pagekit/blocks/styles.no-preflight.css?url";
import { PageRender, resolvePage } from "@pagekit/render";
import { createRoot } from "react-dom/client";
import fragment from "../hosts/fragment.html?raw";
import { kit, pageData } from "./fixture";

const q = new URLSearchParams(location.search);
const host = q.get("host") ?? "none";
const css = q.get("css") ?? "standard";
const sheets: string[] = [];
const pk = ({ standard, important, "no-preflight": noPreflight } as Record<string, string>)[css];
if (host !== "none") sheets.push(`/hosts/${host}.css`);
if (pk) q.get("order") === "host-last" ? sheets.unshift(pk) : sheets.push(pk);
await Promise.all(sheets.map((href) => new Promise((ok) => {
  const l = Object.assign(document.createElement("link"), { rel: "stylesheet", href, onload: ok, onerror: ok });
  document.head.append(l);
})));
document.getElementById("host")!.innerHTML = fragment;
const data = await resolvePage(pageData(q.get("page"), "light"), kit);
createRoot(document.getElementById("root")!).render(<PageRender kit={kit} data={data} wrap={false} />);
await new Promise((r) => setTimeout(r, 50));
await document.fonts.ready;
document.documentElement.dataset.ready = "1";
