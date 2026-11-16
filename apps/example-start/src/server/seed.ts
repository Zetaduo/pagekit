import type { Data } from "@pagekitjs/core";
import type { Storage } from "@pagekitjs/persistence";
import { apiKit } from "./api-kit";

export const PUBLISHED_HEADING = "Published home";
export const DRAFT_HEADING = "Draft home";
export const PUBLISHED_CALLOUT = "Published callout";
export const DRAFT_CALLOUT = "Draft callout";

function block(type: string, id: string, props: Record<string, unknown>) {
  const defaults = apiKit.editorConfig.components?.[type]?.defaultProps as Record<string, unknown> | undefined;
  if (!defaults) throw new Error(`example-start: seed is missing block ${type}`);
  return { type, props: { ...defaults, ...props, id } };
}

function pageData(heading: string, callout: string): Data {
  return {
    root: { props: { title: "Home" } },
    content: [
      block("Heading", "heading-home", { text: heading, level: "h1" }),
      block("Button", "button-docs", { label: "Read the docs", href: { href: "/docs" } }),
      block("Image", "image-coast", { image: { src: "https://images.example/coast.png", alt: "Coast", width: 1200, height: 800 } }),
      block("Callout", "callout-home", { title: callout, body: "This block is rendered by the public site.", tone: "info", rating: 4 }),
    ],
  } as Data;
}

/** Home page with a published snapshot and a newer draft, so preview and the live site differ. */
export async function seedDemo(storage: Storage): Promise<{ id: string }> {
  const existing = await storage.getBySlug("home");
  if (existing) return { id: existing.id };
  const created = await storage.create({ title: "Home", slug: "home", data: pageData(PUBLISHED_HEADING, PUBLISHED_CALLOUT) });
  const saved = await storage.saveDraft(created.id, { data: pageData(PUBLISHED_HEADING, PUBLISHED_CALLOUT), components: apiKit.versions }, created.revision);
  const published = await storage.publish(saved.id, saved.revision);
  await storage.saveDraft(published.id, { data: pageData(DRAFT_HEADING, DRAFT_CALLOUT), components: apiKit.versions }, published.revision);
  return { id: created.id };
}
