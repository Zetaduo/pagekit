/** Field-option helpers shared by block schemas. No React, no renders. */

export const opts = <T extends string>(...values: readonly (readonly [T, string])[]) =>
  values.map(([value, label]) => ({ value, label }));

export type Size = "none" | "sm" | "md" | "lg" | "xl";
export const sizeOptions = opts<Size>(["none", "None"], ["sm", "S"], ["md", "M"], ["lg", "L"], ["xl", "XL"]);

export type Align = "left" | "center" | "right";
export const alignOptions = opts<Align>(["left", "Left"], ["center", "Center"], ["right", "Right"]);

export type Tone = "none" | "bg" | "muted" | "surface" | "primary" | "secondary";
export const toneOptions = opts<Tone>(["none", "None"], ["bg", "Page"], ["muted", "Muted"], ["surface", "Surface"], ["primary", "Primary"], ["secondary", "Secondary"]);

/** Inspector section for a field (fields v2). */
export const section = (name: string) => ({ metadata: { pagekit: { section: name } } }) as const;

/** The `animation` field in the inspector's "Motion" section. */
export const motionField = (extra: { stagger?: boolean; parallax?: boolean; interactions?: boolean } = {}) =>
  ({ type: "animation", label: "Animation", ...extra, ...section("Motion") });

export const toggle = (label: string) =>
  ({ type: "radio" as const, label, options: [{ label: "On", value: true }, { label: "Off", value: false }] });

/** `responsive` field config wrapping a select. */
export const responsiveSelect = (label: string, options: { label: string; value: unknown }[]) =>
  ({ type: "responsive", label, field: { type: "select", options } });

export const columnOptions = [1, 2, 3, 4, 5, 6].map((n) => ({ label: String(n), value: n }));

/** Object field used by CTA-shaped props (`label` + `link`). */
export const ctaFields = (label: string) =>
  ({ type: "object", label, objectFields: { label: { type: "text" }, link: { type: "link" } } });
