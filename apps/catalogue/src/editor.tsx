import "@fontsource/inter/400.css";
import "@fontsource/inter/600.css";
import "./host.css";
import "@puckeditor/core/puck.css";
import "@pagekit/editor/styles.css";
import "@pagekit/fields/styles.css";
import "@pagekit/blocks/styles.css";
import { PageEditor } from "@pagekit/editor";
import { createRoot } from "react-dom/client";
import { kit, pageData } from "./fixture";

createRoot(document.getElementById("root")!).render(<PageEditor kit={kit} initialData={pageData(new URLSearchParams(location.search).get("page"))} />);
