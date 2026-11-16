import { createServerFn } from "@tanstack/react-start";
import { getStorage } from "./storage";

export const listAdminPages = createServerFn({ method: "GET" }).handler(async () => {
  const storage = await getStorage();
  const { items } = await storage.list();
  return items.map(({ id, title, slug }) => ({ id, title, slug }));
});

export const getEditorConfig = createServerFn({ method: "GET" }).handler(async () => ({
  token: process.env.EDITOR_TOKEN ?? "dev-token",
  siteUrl: (process.env.PAGEKIT_SITE_URL ?? "").replace(/\/$/, ""),
}));

export const createAdminPage = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("Missing page");
    const title = (input as { title?: unknown }).title;
    const slug = (input as { slug?: unknown }).slug;
    if (typeof title !== "string" || !title.trim() || typeof slug !== "string" || !slug.trim()) throw new Error("Title and slug are required");
    return { title: title.trim(), slug: slug.trim() };
  })
  .handler(async ({ data }) => {
    try {
      const storage = await getStorage();
      const page = await storage.create({ title: data.title, slug: data.slug });
      return { id: page.id };
    } catch (e) {
      return { error: e instanceof Error ? e.message : "Could not create the page" };
    }
  });
