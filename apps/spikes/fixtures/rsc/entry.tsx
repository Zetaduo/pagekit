// Server entry for the RSC import-graph spike: only the render path, as a public page would use it.
import { createPagekit } from "@pagekit/core";
import { PageRender, resolvePage } from "@pagekit/render";
import { basicBlocks } from "@pagekit/blocks";

export const kit = createPagekit({ presets: [basicBlocks], unknownFieldTypes: "ignore" });
export { PageRender, resolvePage };
