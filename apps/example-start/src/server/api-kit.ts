import { basicBlockRenders, pageRoot } from "@pagekitjs/blocks";
import { basicBlockSchemas } from "@pagekitjs/blocks/schema";
import { createPagekit } from "@pagekitjs/core";
import { AdminCallout } from "../content/callout";
import { calloutSchema, ratingSchema } from "../content/schema";

/**
 * Kit for the content API: schemas (including Callout and rating) plus reference renders so
 * `createPagekit` can validate saves. Field inputs stay on the editor kit.
 */
export const apiKit = createPagekit({
  schema: { components: [...basicBlockSchemas, calloutSchema], fields: [ratingSchema] },
  components: { ...basicBlockRenders, Callout: AdminCallout },
  root: pageRoot as never,
  unknownFieldTypes: "ignore",
});
