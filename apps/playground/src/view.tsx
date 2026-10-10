import "@fontsource/inter/400.css";
import "@fontsource/inter/600.css";
import "@pagekitjs/blocks/styles.css";
import { PageRender } from "@pagekitjs/render";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Data } from "@pagekitjs/core";
import { kit, transport } from "./kit";

/** The "public page": renders the PUBLISHED data only. */
function View({ id }: { id: string }) {
  const [state, setState] = useState<{ data: Data } | "missing" | null>(null);
  useEffect(() => {
    transport.load(id).then((p) => setState(p.published ? { data: p.published.data } : "missing"), () => setState("missing"));
  }, [id]);
  if (state === null) return null;
  if (state === "missing") return <p id="not-published">Not published yet.</p>;
  return <PageRender kit={kit} data={state.data} />;
}

createRoot(document.getElementById("root")!).render(<View id={new URLSearchParams(location.search).get("page") ?? "home"} />);
