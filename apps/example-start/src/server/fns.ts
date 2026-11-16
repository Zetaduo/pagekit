import { createServerFn } from "@tanstack/react-start";

/**
 * Public config only. The editor bearer is never returned: the operator types it, and every
 * read/write goes through `createRequestHandler`, which checks `Authorization`.
 */
export const getSiteUrl = createServerFn({ method: "GET" }).handler(async () => ({
  siteUrl: (process.env.PAGEKIT_SITE_URL ?? "").replace(/\/$/, ""),
}));
