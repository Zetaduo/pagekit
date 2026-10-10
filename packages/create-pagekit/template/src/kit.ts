import { basicBlocks, pageRoot } from "@pagekitjs/kit/blocks";
import { createPagekit } from "@pagekitjs/kit/core";
import { defaultFields } from "@pagekitjs/kit/fields";
import { localStorageTransport } from "@pagekitjs/kit/persistence";

// Your kit: built-in fields + blocks. Add your own with defineComponent() (see the pagekit docs).
export const kit = createPagekit({ presets: [defaultFields, basicBlocks], root: pageRoot as never });

// Zero-backend persistence for local development. Swap for fetchTransport() + createRequestHandler() on a server.
export const transport = localStorageTransport({ key: "{{name}}:pages" });
