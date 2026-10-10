import { createPagekit, ENVELOPE_SCHEMA_VERSION, type Data, type PageEnvelope } from "@pagekitjs/core";
import { basicBlocks, pageRoot } from "@pagekitjs/blocks";
import { defaultFields } from "@pagekitjs/fields";
import { localStorageTransport } from "@pagekitjs/persistence";
// Host blocks/fields under src/pagekit/, discovered by `pagekit generate` (kept fresh by the Vite recipe in dev).
import { registry } from "./pagekit/pagekit.generated";

export const kit = createPagekit({
  presets: [defaultFields, basicBlocks],
  registry,
  categories: { marketing: { title: "Marketing" } },
  root: pageRoot as never,
  pageMeta: {
    description: { type: "textarea", label: "SEO description", maxLength: 160 },
  },
});

const node = (type: string, id: string, props: Record<string, unknown> = {}) => ({
  type,
  props: { ...(kit.editorConfig.components[type]!.defaultProps as object), id, ...props },
});

const page = (id: string, title: string, content: Data["content"]): PageEnvelope => ({
  id,
  schemaVersion: ENVELOPE_SCHEMA_VERSION,
  puck: "0.23.0",
  components: {},
  meta: { title, slug: id },
  draft: { root: { props: { ...pageRoot.defaultProps, title } }, content } as Data,
  revision: 1,
  updatedAt: new Date(0).toISOString(),
});

export const seed: PageEnvelope[] = [
  page("home", "Home", [
    node("Section", "Section-hero", {
      paddingY: "lg",
      content: [
        node("Heading", "Heading-hero", { text: "Build pages, not tickets", level: "h1" }),
        node("Text", "Text-hero", { text: "Edit this page: changes autosave to localStorage.", variant: "lead" }),
        node("Button", "Button-hero", { label: "See pricing", href: { href: "/pricing" } }),
        node("Image", "Image-hero", {}),
      ],
    }),
  ]),
  page("pricing", "Pricing", [node("Heading", "Heading-pricing", { text: "Pricing" })]),
  page("about", "About us", [node("Heading", "Heading-about", { text: "About" })]),
];

export const STORAGE_KEY = "pagekit:playground";
export const transport = localStorageTransport({ key: STORAGE_KEY, seed });
