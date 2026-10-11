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

const published = (p: PageEnvelope): PageEnvelope => ({ ...p, published: { data: p.draft, meta: p.meta, at: p.updatedAt, revision: 1 } });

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
  // #27: motion fixture (published, so /view.html?page=motion renders it): load / in-view / scroll triggers below a
  // tall first band, a hover+spring box. Used by e2e/motion.spec.ts.
  published(page("motion", "Motion", [
    node("Section", "Section-load", { paddingY: "xl", animation: { preset: "fade-up", trigger: "load", duration: 800 }, content: [node("Heading", "Heading-load", { text: "Loads in", level: "h1" })] }),
    node("Spacer", "Spacer-motion", { size: "24" }),
    node("Section", "Section-gap", { paddingY: "xl", content: [node("Text", "Text-gap", { text: "Scroll down", variant: "lead" })] }),
    node("Section", "Section-gap2", { paddingY: "xl", content: [node("Text", "Text-gap2", { text: "Keep going" })] }),
    node("Section", "Section-inview", { paddingY: "lg", animation: { preset: "zoom-in", trigger: "in-view" }, content: [node("Heading", "Heading-inview", { text: "Revealed in view" })] }),
    node("Section", "Section-scroll", { paddingY: "lg", animation: { preset: "slide-left", trigger: "scroll" }, content: [node("Heading", "Heading-scroll", { text: "Scroll-linked" })] }),
    node("Box", "Box-spring", { animation: { preset: "none", hover: "lift", tap: "press", spring: true }, content: [node("Text", "Text-spring", { text: "Hover me" })] }),
  ])),
  page("pricing", "Pricing", [node("Heading", "Heading-pricing", { text: "Pricing" })]),
  page("about", "About us", [node("Heading", "Heading-about", { text: "About" })]),
];

export const STORAGE_KEY = "pagekit:playground";
export const transport = localStorageTransport({ key: STORAGE_KEY, seed });
