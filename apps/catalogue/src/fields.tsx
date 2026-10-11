/**
 * Field-state gallery (Phase 3b visual baselines): every pagekit built-in field UI in an inspector-width card,
 * rendered default / error / disabled. Hover and focus are applied by Playwright on the default instance.
 * `?theme=dark` switches the editor UI theme.
 */
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@pagekitjs/fields/styles.css";
import { BUILTIN_FIELD_TYPES, builtinFields, defaultFields, directSubField, FieldPortalProvider, FieldShell, fieldRules, rowLayout, SubFieldProvider } from "@pagekitjs/fields";
import { IMAGES } from "./fixture";
import { useState } from "react";
import { createRoot } from "react-dom/client";

const theme = new URLSearchParams(location.search).get("theme") === "dark" ? "dark" : "light";
const sizes = [{ label: "Small", value: "sm" }, { label: "Medium", value: "md" }, { label: "Large", value: "lg" }];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const GALLERY: Record<string, { field: any; value: unknown; error: string; pair?: any; pairValue?: unknown }> = {
  text: { field: { type: "text", label: "Heading", placeholder: "Write a heading", metadata: { pagekit: { description: "Shown at the top of the section", maxLength: 60 } } }, value: "Build pages, not tickets", error: "Required" },
  textarea: { field: { type: "textarea", label: "Body", placeholder: "Write something" }, value: "Edit this page: changes autosave.", error: "Max 140 characters" },
  number: { field: { type: "number", label: "Gap", min: 0, max: 96, metadata: { pagekit: { unit: "px" } } }, value: 24, error: "Max 96" },
  select: { field: { type: "select", label: "Size", options: sizes }, value: "md", error: "Choose a size" },
  radio: { field: { type: "radio", label: "Align", options: [{ label: "Left", value: "left" }, { label: "Center", value: "center" }, { label: "Right", value: "right" }] }, value: "left", error: "Choose an alignment" },
  array: { field: { type: "array", label: "Links", arrayFields: { label: { type: "text" }, href: { type: "text" } }, getItemSummary: (i: { label?: string }) => i.label }, value: [{ label: "Pricing", href: "/pricing" }, { label: "Docs", href: "/docs" }], error: "At least 3 links" },
  object: { field: { type: "object", label: "SEO", objectFields: { metaTitle: { type: "text" }, noIndex: { type: "radio", options: [{ label: "Index", value: false }, { label: "No index", value: true }] } } }, value: { metaTitle: "Home", noIndex: false }, error: "Invalid" },
  external: { field: { type: "external", label: "Author", fetchList: async () => [{ id: 1, name: "Ada Lovelace" }], getItemSummary: (v: { name: string }) => v.name }, value: { id: 1, name: "Ada Lovelace" }, error: "Author is required" },
  // Fields v2 control variants (#25): same built-in types, different presentation.
  toggle: { field: { type: "radio", label: "Sticky", options: [{ label: "On", value: true }, { label: "Off", value: false }] }, value: true, error: "Required" },
  slider: { field: { type: "number", label: "Opacity", min: 0, max: 100, metadata: { pagekit: { unit: "%", control: "slider" } } }, value: 60, error: "Max 100" },
  display: { field: { type: "radio", label: "Display", options: [{ label: "Block", value: "block" }, { label: "Flex", value: "flex" }, { label: "Grid", value: "grid" }, { label: "None", value: "none" }] }, value: "block", error: "Choose a display" },
  overflow: { field: { type: "radio", label: "Overflow", options: [{ label: "Visible", value: "visible" }, { label: "Hidden", value: "hidden" }, { label: "Clip", value: "clip" }, { label: "Scroll", value: "scroll" }] }, value: "visible", error: "Choose overflow" },
  pair: { field: { type: "number", label: "W", metadata: { pagekit: { width: "half", unit: "px" } } }, value: 462, error: "Too wide", pair: { type: "number", label: "H", metadata: { pagekit: { width: "half", unit: "px" } } }, pairValue: 154 },
};
export const STATES = ["default", "error", "disabled"] as const;
export const V2_VARIANTS = ["toggle", "slider", "display", "overflow", "pair"] as const;

/** Phase 6b: pagekit field types (defaultFields), framed like the editor does (FieldShell + render). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const CUSTOM_GALLERY: Record<string, { field: any; value: unknown; error: string }> = {
  color: { field: { type: "color", label: "Background", alpha: true }, value: "#3b82f6cc", error: "Pick a brand colour" },
  image: { field: { type: "image", label: "Hero image" }, value: { src: IMAGES[0], alt: "Product screenshot", width: 800, height: 450, focal: { x: 0.3, y: 0.4 } }, error: "Alt text is required" },
  link: { field: { type: "link", label: "Link" }, value: { href: "/pricing", target: "_blank" }, error: "Use http(s), mailto, tel, / or # links" },
  icon: { field: { type: "icon", label: "Icon" }, value: "sparkles", error: "Choose an icon" },
  spacing: { field: { type: "spacing", label: "Spacing" }, value: { margin: { top: "0", right: "auto", bottom: "8", left: "auto" }, padding: { top: "6", right: "6", bottom: "6", left: "6" } }, error: "Invalid spacing" },
  typography: { field: { type: "typography", label: "Heading style" }, value: { preset: "h2", weight: 600 }, error: "Choose a preset" },
  responsive: { field: { type: "responsive", label: "Columns", field: { type: "select", options: [1, 2, 3, 4].map((n) => ({ label: String(n), value: n })) } }, value: { base: 1, md: 3 }, error: "Required" },
  code: { field: { type: "code", label: "Custom CSS", language: "css", rows: 5 }, value: ".hero {\n  padding: 4rem 0;\n  color: var(--pagekit-color-fg);\n}", error: "Invalid CSS" },
  date: { field: { type: "date", label: "Publish date", locale: "en-US" }, value: "2026-10-10", error: "Date is in the past" },
  gradient: { field: { type: "gradient", label: "Background" }, value: { kind: "linear", angle: 135, stops: [{ color: "#6366f1", at: 0 }, { color: "#0ea5e9", at: 100 }] }, error: "At least two stops" },
  shadow: { field: { type: "shadow", label: "Elevation" }, value: { layers: [{ x: 0, y: 8, blur: 24, spread: -4, color: "#0f172a33" }] }, error: "Invalid shadow" },
};
export const CUSTOM_TYPES = Object.keys(CUSTOM_GALLERY);
const registry = Object.fromEntries((defaultFields.fields ?? []).map((f) => [f.type, f]));

function CustomInstance({ type, state, portal }: { type: string; state: (typeof STATES)[number]; portal: HTMLElement | null }) {
  const g = CUSTOM_GALLERY[type]!;
  const [value, setValue] = useState(g.value);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const Render = registry[type]!.render as any;
  return (
    <div data-pk-gallery={type} data-state={state} style={{ width: 296, boxSizing: "border-box", padding: 16, background: "var(--pagekit-ui-panel)" }}>
      <FieldShell label={g.field.label} name={type} error={state === "error" ? g.error : undefined} readOnly={state === "disabled"} layout={rowLayout(fieldRules(g.field), registry[type]!.layout ?? "stacked")}>
        <Render field={g.field} name={type} id={`g-${type}-${state}`} value={value} onChange={setValue} readOnly={state === "disabled"} ctx={{ portalContainer: portal }} />
      </FieldShell>
    </div>
  );
}

function Instance({ type, state }: { type: string; state: (typeof STATES)[number] }) {
  const g = GALLERY[type]!;
  const [value, setValue] = useState(g.value);
  const [pairValue, setPairValue] = useState(g.pairValue);
  const C = builtinFields[g.field.type as keyof typeof builtinFields];
  const one = <C field={g.field} name={type} id={`g-${type}-${state}`} value={value} onChange={setValue} error={state === "error" ? g.error : undefined} disabled={state === "disabled"} />;
  return (
    <div data-pk-gallery={type} data-state={state} style={{ width: 296, boxSizing: "border-box", padding: 16, background: "var(--pagekit-ui-panel)" }}>
      {g.pair ? (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {one}
          <C field={g.pair} name={`${type}-2`} id={`g-${type}-${state}-2`} value={pairValue} onChange={setPairValue} disabled={state === "disabled"} />
        </div>
      ) : one}
    </div>
  );
}

function Gallery() {
  const [portal, setPortal] = useState<HTMLElement | null>(null);
  return (
    <div className="pagekit__root pagekit__editor" data-theme={theme}>
      {/* Inline layout: this app has no Tailwind build of its own; only the field UIs are styled by @pagekitjs/fields. */}
      <div style={{ display: "flex", flexWrap: "wrap", alignContent: "flex-start", gap: 16, padding: 16, minHeight: "100vh", background: "var(--pagekit-ui-canvas)", fontFamily: "var(--pagekit-ui-font-sans)" }}>
        <FieldPortalProvider value={portal}>
          <SubFieldProvider value={directSubField}>
            {[...BUILTIN_FIELD_TYPES.filter((t) => GALLERY[t]), ...V2_VARIANTS].map((t) => (
              <section key={t} aria-label={t} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {STATES.map((s) => <Instance key={s} type={t} state={s} />)}
              </section>
            ))}
            {CUSTOM_TYPES.map((t) => (
              <section key={t} aria-label={t} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {STATES.map((s) => <CustomInstance key={s} type={t} state={s} portal={portal} />)}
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
