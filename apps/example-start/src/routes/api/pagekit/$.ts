import { createFileRoute } from "@tanstack/react-router";
import { createAdminHandler } from "../../../server/handler";
import { getStorage } from "../../../server/storage";

async function handle({ request }: { request: Request }) {
  const storage = await getStorage();
  return createAdminHandler({ storage, corsOrigin: process.env.PAGEKIT_CORS_ORIGIN })(request);
}

export const Route = createFileRoute("/api/pagekit/$")({
  server: {
    handlers: {
      GET: handle,
      POST: handle,
      PUT: handle,
      DELETE: handle,
      OPTIONS: handle,
    },
  },
});
