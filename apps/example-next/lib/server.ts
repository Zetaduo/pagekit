import "server-only";
import path from "node:path";
import { createRequestHandler, type Storage } from "@pagekitjs/persistence";
import { withCors } from "./cors";
import { fileStorage } from "./file-storage";
import { renderKit } from "./render-kit";

// HOST CODE: one Storage per server process (Next may evaluate modules more than once in dev).
const g = globalThis as { __pkStorage?: Promise<Storage> };

export function getStorage(): Promise<Storage> {
  g.__pkStorage ??= (async () => {
    const file = process.env.PAGEKIT_DATA ? path.resolve(/*turbopackIgnore: true*/ process.env.PAGEKIT_DATA) : path.join(process.cwd(), ".data", "pages.json");
    const s = fileStorage(file);
    if (!(await s.list({ limit: 1 })).items.length) {
      await s.create({
        title: "Home",
        slug: "home",
        data: { root: { props: { title: "Home" } }, content: [{ type: "Heading", props: { id: "Heading-seed", text: "Hello from Next.js", level: "h1" } }] } as never,
      });
    }
    return s;
  })();
  return g.__pkStorage;
}

/** Demo auth: a shared bearer token. Real hosts check their session (cookies(), auth()…) here. */
export const editorToken = () => process.env.EDITOR_TOKEN ?? "dev-token";

export async function apiHandler(req: Request): Promise<Response> {
  const handler = createRequestHandler({
    storage: await getStorage(),
    basePath: "/api/pagekit",
    // Migrate on read + validate block props on save (render kit: built-in field rules).
    kit: renderKit,
    authorize: (r, action) => (action === "view" ? true : r.headers.get("authorization") === `Bearer ${editorToken()}` ? { userId: "editor" } : false),
  });
  return withCors(handler, process.env.PAGEKIT_CORS_ORIGIN)(req);
}
