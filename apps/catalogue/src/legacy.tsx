import "@fontsource/inter/400.css";
import "@fontsource/inter/600.css";
import "@pagekit/blocks/styles.css";
import { PageRender, resolvePage } from "@pagekit/render";
import { createRoot } from "react-dom/client";
import { importFixture, LEGACY_FIXTURES, legacyKit } from "./legacy-kit";

// /legacy.html?f=<fixture>&v=legacy|expected&published=1 — the legacy payload imported + migrated in the browser,
// or the committed expected envelope; Playwright checks both render identically and against golden screenshots.
const q = new URLSearchParams(location.search);
const fx = LEGACY_FIXTURES[q.get("f") ?? ""];
if (!fx) throw new Error("unknown fixture");
const page = q.get("v") === "expected" ? fx.expected : importFixture(fx.raw);
const missing: string[] = [];
const data = await resolvePage(page, legacyKit, { published: q.get("published") === "1", onMissing: (t) => missing.push(t) });
createRoot(document.getElementById("root")!).render(<PageRender kit={legacyKit} data={data} wrap={false} />);
document.documentElement.dataset.missing = missing.join(",");
document.documentElement.dataset.ready = "1";
