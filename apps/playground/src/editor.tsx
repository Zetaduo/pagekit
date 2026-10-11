import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@puckeditor/core/puck.css";
import "@pagekitjs/editor/styles.css";
import "@pagekitjs/fields/styles.css";
import "@pagekitjs/blocks/styles.css";
import { PageEditor } from "@pagekitjs/editor";
import { productLinks } from "./links";
import { createRoot } from "react-dom/client";
import { kit, transport } from "./kit";
import { patternSource, playgroundMedia } from "./media";

const params = new URLSearchParams(location.search);
const pageId = params.get("page") ?? "home";
const theme = params.get("theme") === "dark" ? "dark" : "light";

createRoot(document.getElementById("root")!).render(
  <PageEditor
    kit={kit}
    transport={transport}
    pageId={pageId}
    theme={theme}
    // #36: pages (from transport.listPages) + a fake products catalogue in the link picker.
    linkProviders={[productLinks]}
    // ?media=1: a seeded memoryMedia library + a custom tab. Without it, the media modal wraps the
    // transport's (deprecated) uploadAsset into a session library (#23).
    {...(params.get("media") === "1" ? { media: playgroundMedia, mediaSources: [patternSource] } : {})}
    // ?menu=host: a host context-menu entry (#17), appended to the defaults.
    {...(params.get("menu") === "host"
      ? { contextMenu: (ctx, defaults) => [...defaults, "separator", { id: "host-log", label: "Log block id", onSelect: () => { document.title = `menu:${ctx.item?.props.id ?? ctx.zone}`; } }] }
      : {})}
    autosave={{ debounceMs: Number(params.get("debounce") ?? 800) }}
    onExit={() => location.assign(`/view.html?page=${encodeURIComponent(pageId)}`)}
    slots={{ headerEnd: <a href={`/view.html?page=${encodeURIComponent(pageId)}`} target="_blank" rel="noreferrer" className="px-2 text-ui-label text-ui-accent-text">View</a> }}
  />,
);
