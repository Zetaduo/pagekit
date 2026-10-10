import { basicBlocks, pageRoot } from "@pagekitjs/blocks";
import { createPagekit } from "@pagekitjs/core";

/** Render-only kit (server SSR + public pages): no field UIs. */
export const renderKit = createPagekit({ presets: [basicBlocks], root: pageRoot as never, unknownFieldTypes: "ignore" });
