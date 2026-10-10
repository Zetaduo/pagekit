// Server entry for the RSC import-graph spike: only the render path, as a public page would use it.
import { createPagekit } from "@pagekitjs/core";
import { PageRender, resolvePage } from "@pagekitjs/render";
import { basicBlocks } from "@pagekitjs/blocks";

export const kit = createPagekit({ presets: [basicBlocks], unknownFieldTypes: "ignore" });
export { PageRender, resolvePage };
