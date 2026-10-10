/**
 * Field-state gallery (Phase 3b visual baselines): every pagekit built-in field UI in an inspector-width card,
 * rendered default / error / disabled. Hover and focus are applied by Playwright on the default instance.
 * `?theme=dark` switches the editor UI theme.
 */
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@pagekit/fields/styles.css";
import { BUILTIN_FIELD_TYPES, builtinFields, directSubField, FieldPortalProvider, SubFieldProvider } from "@pagekit/fields";
import { useState } from "react";
import { createRoot } from "react-dom/client";

const theme = new URLSearchParams(location.search).get("theme") === "dark" ? "dark" : "light";
const sizes = [{ label: "Small", value: "sm" }, { label: "Medium", value: "md" }, { label: "Large", value: "lg" }];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const GALLERY: Record<string, { field: any; value: unknown; error: string }> = {
  text: { field: { type: "text", label: "Heading", placeholder: "Write a heading", metadata: { pagekit: { description: "Shown at the top of the section", maxLength: 60 } } }, value: "Build pages, not tickets", error: "Required" },
  textarea: { field: { type: "textarea", label: "Body", placeholder: "Write something" }, value: "Edit this page: changes autosave.", error: "Max 140 characters" },
  number: { field: { type: "number", label: "Gap", min: 0, max: 96, metadata: { pagekit: { unit: "px" } } }, value: 24, error: "Max 96" },
  select: { field: { type: "select", label: "Size", options: sizes }, value: "md", error: "Choose a size" },
  radio: { field: { type: "radio", label: "Align", options: [{ label: "Left", value: "left" }, { label: "Center", value: "center" }, { label: "Right", value: "right" }] }, value: "left", error: "Choose an alignment" },
  array: { field: { type: "array", label: "Links", arrayFields: { label: { type: "text" }, href: { type: "text" } }, getItemSummary: (i: { label?: string }) => i.label }, value: [{ label: "Pricing", href: "/pricing" }, { label: "Docs", href: "/docs" }], error: "At least 3 links" },
  object: { field: { type: "object", label: "SEO", objectFields: { metaTitle: { type: "text" }, noIndex: { type: "radio", options: [{ label: "Index", value: false }, { label: "No index", value: true }] } } }, value: { metaTitle: "Home", noIndex: false }, error: "Invalid" },
  external: { field: { type: "external", label: "Author", fetchList: async () => [{ id: 1, name: "Ada Lovelace" }], getItemSummary: (v: { name: string }) => v.name }, value: { id: 1, name: "Ada Lovelace" }, error: "Author is required" },
};
export const STATES = ["default", "error", "disabled"] as const;

function Instance({ type, state }: { type: string; state: (typeof STATES)[number] }) {
  const g = GALLERY[type]!;
  const [value, setValue] = useState(g.value);
  const C = builtinFields[type as keyof typeof builtinFields];
  return (
    <div data-pk-gallery={type} data-state={state} style={{ width: 296, boxSizing: "border-box", padding: 16, background: "var(--pagekit-ui-panel)" }}>
      <C field={g.field} name={type} id={`g-${type}-${state}`} value={value} onChange={setValue} error={state === "error" ? g.error : undefined} disabled={state === "disabled"} />
    </div>
  );
}

function Gallery() {
  const [portal, setPortal] = useState<HTMLElement | null>(null);
  return (
    <div className="pagekit__root pagekit__editor" data-theme={theme}>
      {/* Inline layout: this app has no Tailwind build of its own; only the field UIs are styled by @pagekit/fields. */}
      <div style={{ display: "flex", flexWrap: "wrap", alignContent: "flex-start", gap: 16, padding: 16, minHeight: "100vh", background: "var(--pagekit-ui-canvas)", fontFamily: "var(--pagekit-ui-font-sans)" }}>
        <FieldPortalProvider value={portal}>
          <SubFieldProvider value={directSubField}>
            {BUILTIN_FIELD_TYPES.filter((t) => GALLERY[t]).map((t) => (
              <section key={t} aria-label={t} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {STATES.map((s) => <Instance key={s} type={t} state={s} />)}
              </section>
            ))}
          </SubFieldProvider>
        </FieldPortalProvider>
      </div>
      <div ref={setPortal} className="pagekit__portal-root" />
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<Gallery />);
