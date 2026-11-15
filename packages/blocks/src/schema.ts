/**
 * Block schemas without reference renders. This entry does not import React, lucide, or motion.
 */
import { actionSchemas } from "./actions.schema";
import { layoutSchemas } from "./layout.schema";
import { marketingSchemas } from "./marketing.schema";
import { mediaSchemas } from "./media.schema";
import { typographySchemas } from "./typography.schema";

export const basicBlockSchemas = [...layoutSchemas, ...typographySchemas, ...actionSchemas, ...mediaSchemas, ...marketingSchemas];
