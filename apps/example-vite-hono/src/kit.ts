import { basicBlocks, pageRoot } from "@pagekit/blocks";
import { createPagekit } from "@pagekit/core";
import { defaultFields } from "@pagekit/fields";

export const kit = createPagekit({
  presets: [defaultFields, basicBlocks],
  root: pageRoot as never,
  pageMeta: { description: { type: "textarea", label: "SEO description", maxLength: 160 } },
});
