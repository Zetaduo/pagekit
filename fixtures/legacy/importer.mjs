// One-off legacyImporter options for fixtures/legacy (roadmap §12): component renames, prop rewrites, zones → slots.
// Used by `pagekit import --legacy fixtures/legacy --importer fixtures/legacy/importer.mjs …` and the catalogue tests.
/** @type {import("@pagekitjs/core").LegacyImportOptions} */
export const importer = {
  components: { HeroSection: "Section", HeadingBlock: "Heading", TextBlock: "Text", CtaButton: "Button", CardRow: "Multicolumn" },
  props: {
    Section: (p) => ({ id: p.id, content: p.content ?? [], background: p.bg ?? "none", paddingY: p.spacing ?? "md", maxWidth: p.width ?? "lg" }),
    Heading: (p) => ({ id: p.id, text: p.title, level: p.tag ?? "h2", size: p.size ?? "auto", align: p.align ?? "left" }),
    Text: (p) => ({ id: p.id, text: p.body, variant: p.style ?? "body", align: p.align ?? "left" }),
    Button: (p) => ({ id: p.id, label: p.text, href: p.url ? { href: p.url } : null, variant: p.style ?? "primary", size: "md", fullWidth: false }),
    // Two legacy DropZones become Multicolumn's per-column slots (zones are moved into `_c1`/`_c2` first).
    Multicolumn: (p) => ({ id: p.id, gap: p.gap ?? "md", stackBelow: "md", columns: [{ span: 6, content: p._c1 ?? [] }, { span: 6, content: p._c2 ?? [] }] }),
  },
  zonesToSlots: { HeroSection: { content: "content" }, CardRow: { "column-1": "_c1", "column-2": "_c2" } },
};
export default importer;
