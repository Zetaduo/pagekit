import { createRequestHandler, type Storage } from "@pagekitjs/persistence";
import { apiKit } from "./api-kit";
import { withCors } from "./cors";

/** Demo auth. A real admin checks its session here. */
export const editorToken = () => process.env.EDITOR_TOKEN ?? "dev-token";

export function createAdminHandler(opts: { storage: Storage; corsOrigin?: string; token?: string }): (req: Request) => Promise<Response> {
  const token = opts.token ?? editorToken();
  const handler = createRequestHandler({
    storage: opts.storage,
    kit: apiKit,
    basePath: "/api/pagekit",
    authorize: (req, action) => (action === "view" ? true : req.headers.get("authorization") === `Bearer ${token}` ? { userId: "editor" } : false),
  });
  return withCors(handler, opts.corsOrigin);
}
