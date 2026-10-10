import { basicBlocks, pageRoot } from "@pagekitjs/blocks";
import { createPagekit } from "@pagekitjs/core";
import { defaultFields } from "@pagekitjs/fields";

export const kit = createPagekit({
  presets: [defaultFields, basicBlocks],
  root: pageRoot as never,
  pageMeta: { description: { type: "textarea", label: "SEO description", maxLength: 160 } },
});
