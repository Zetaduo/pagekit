import { basicBlocks, pageRoot } from "@pagekit/blocks";
import { createPagekit } from "@pagekit/core";

/** Render-only kit (server SSR + public pages): no field UIs. */
export const renderKit = createPagekit({ presets: [basicBlocks], root: pageRoot as never, unknownFieldTypes: "ignore" });
