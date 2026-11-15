import { RENDERS_SCOPE } from "@pagekitjs/core/schema";
import { opts, toneOptions } from "./schema-options";

/** Shared fields/defaults for the page root. The render stays in `pageRoot.tsx`. */
export const pageRootSchema = {
  [RENDERS_SCOPE]: true,
  fields: {
    title: { type: "text" as const, label: "Page title" },
    theme: { type: "radio" as const, options: [{ label: "Light", value: "light" }, { label: "Dark", value: "dark" }] },
    fontPair: { type: "select" as const, label: "Fonts", options: opts(["system", "System"], ["serif-headings", "Serif headings"], ["serif", "Serif"], ["mono-headings", "Mono headings"]) },
    maxWidth: { type: "select" as const, label: "Max width", options: opts(["md", "M"], ["lg", "L"], ["xl", "XL"], ["full", "Full"]) },
    background: { type: "select" as const, options: toneOptions.filter((o) => o.value !== "none") },
    tokens: {
      type: "array" as const,
      label: "Token overrides",
      arrayFields: { token: { type: "text" as const, label: "Token (--pagekit-…)" }, value: { type: "text" as const } },
      defaultItemProps: { token: "--pagekit-color-primary", value: "" },
      getItemSummary: (t: { token?: string } | undefined) => t?.token || "Token",
    },
  },
  defaultProps: { title: "", theme: "light" as const, fontPair: "system" as const, maxWidth: "full" as const, background: "bg" as const, tokens: [] as { token: string; value: string }[] },
};
