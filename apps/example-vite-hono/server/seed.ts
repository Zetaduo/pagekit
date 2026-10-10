import type { Storage } from "@pagekitjs/persistence";

/** First run: a home page (draft only, so the public site 404s until it is published). */
export async function seedIfEmpty(storage: Storage) {
  if ((await storage.list({ limit: 1 })).items.length) return;
  await storage.create({
    title: "Home",
    slug: "home",
    data: {
      root: { props: { title: "Home" } },
      content: [{ type: "Heading", props: { id: "Heading-seed", text: "Hello from Hono + SQLite", level: "h1" } }],
    } as never,
  });
}
