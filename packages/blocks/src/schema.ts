/**
 * Block schemas without reference renders. This entry does not import React, lucide, or motion.
 *
 * Neutral built-ins only: layout, typography, actions, media, and content sections. None of them
 * call a host router, a data client, or a checkout. Product grids, carts and other app blocks stay
 * in the host and share a schema, not this package.
 */
import { actionSchemas } from "./actions.schema";
import { layoutSchemas } from "./layout.schema";
import { marketingSchemas } from "./marketing.schema";
import { mediaSchemas } from "./media.schema";
import { typographySchemas } from "./typography.schema";

export const basicBlockSchemas = [...layoutSchemas, ...typographySchemas, ...actionSchemas, ...mediaSchemas, ...marketingSchemas];
