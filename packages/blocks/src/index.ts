import "./styles.css";
import { Heading } from "./Heading";

export { Heading };
export { pageRoot, type PageRootProps } from "./pageRoot";
export type { HeadingProps } from "./Heading";
import type { PagekitRegistry } from "@pagekit/core";

/** Default block preset for `createPagekit({ presets: [basicBlocks] })`. More blocks land in Phase 2. */
export const basicBlocks: PagekitRegistry = { components: [Heading] };
