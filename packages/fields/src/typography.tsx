"use client";
import { defineField, FONT_FAMILIES, FONT_SIZES, FONT_WEIGHTS, LETTER_SPACINGS, LINE_HEIGHTS, TYPE_PRESETS, typographyStyle, type FieldRenderProps, type TypographyValue } from "@pagekit/core";
import { z } from "zod";
import { cx, MiniSelect, PillToggle, SubRow } from "./ui";

export { typographyStyle, TYPE_PRESETS, type TypographyValue };
export interface TypographyOptions {
  /** Hide controls: e.g. `["family", "letterSpacing"]`. */
  hide?: Array<"preset" | "family" | "size" | "weight" | "lineHeight" | "letterSpacing" | "style">;
  /** Sample text in the preview. */
  sample?: string;
}

const o = <T extends string | number>(xs: readonly T[], label: (x: T) => string = String) => xs.map((x) => ({ value: x, label: label(x) }));
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const WEIGHT_NAMES: Record<number, string> = { 300: "Light", 400: "Regular", 500: "Medium", 600: "Semibold", 700: "Bold", 800: "Extra bold" };
type Key = keyof Omit<TypographyValue, "preset" | "italic" | "uppercase">;

/** Token typography: preset first, then per-property overrides (each "Preset" = inherit from the preset). */
export function TypographyInput({ field, name, value, onChange, readOnly }: FieldRenderProps<TypographyValue | null, TypographyOptions>) {
  const v = value ?? {};
  const hide = new Set(field.hide ?? []);
  const preset = v.preset ? TYPE_PRESETS[v.preset] : undefined;
  const set = (patch: Partial<TypographyValue>) => {
    const next: TypographyValue = { ...v, ...patch };
    for (const k of Object.keys(next) as Array<keyof TypographyValue>) if (next[k] === undefined || next[k] === false) delete next[k];
    onChange(Object.keys(next).length ? next : null);
  };
  const ph = (k: Key) => (preset && preset[k as keyof typeof preset] !== undefined ? `Preset (${String(preset[k as keyof typeof preset])})` : "Default");
  const label = field.label ?? name;
  return (
    <div className="flex flex-col gap-2" data-pk-field="typography" role="group" aria-label={label}>
      <div className="flex h-14 items-center overflow-hidden rounded-ui-sm border border-ui-divider bg-ui-subtle px-3" aria-hidden data-pk-typography-preview="">
        <span className="truncate text-ui-text" style={{ ...typographyStyle(v), fontSize: undefined, maxHeight: "100%" }}>
          {field.sample ?? "The quick brown fox"}
        </span>
      </div>
      {hide.has("preset") ? null : (
        <SubRow label="Preset"><MiniSelect label={`${label}: preset`} disabled={readOnly} placeholder="None" value={v.preset} options={o(Object.keys(TYPE_PRESETS) as Array<keyof typeof TYPE_PRESETS>, cap)} onChange={(p) => set({ preset: p })} /></SubRow>
      )}
      {hide.has("family") ? null : (
        <SubRow label="Family"><MiniSelect label={`${label}: family`} disabled={readOnly} placeholder={ph("family")} value={v.family} options={o(FONT_FAMILIES, cap)} onChange={(x) => set({ family: x })} /></SubRow>
      )}
      <div className="grid grid-cols-2 gap-2">
        {hide.has("size") ? null : <MiniSelect label={`${label}: size`} disabled={readOnly} placeholder={ph("size").replace("Preset", "Size")} value={v.size} options={o(FONT_SIZES)} onChange={(x) => set({ size: x })} />}
        {hide.has("weight") ? null : <MiniSelect label={`${label}: weight`} disabled={readOnly} placeholder={ph("weight").replace("Preset", "Weight")} value={v.weight} options={o(FONT_WEIGHTS, (w) => WEIGHT_NAMES[w]!)} onChange={(x) => set({ weight: x })} />}
        {hide.has("lineHeight") ? null : <MiniSelect label={`${label}: line height`} disabled={readOnly} placeholder={ph("lineHeight").replace("Preset", "Line")} value={v.lineHeight} options={o(LINE_HEIGHTS, cap)} onChange={(x) => set({ lineHeight: x })} />}
        {hide.has("letterSpacing") ? null : <MiniSelect label={`${label}: letter spacing`} disabled={readOnly} placeholder={ph("letterSpacing").replace("Preset", "Tracking")} value={v.letterSpacing} options={o(LETTER_SPACINGS, cap)} onChange={(x) => set({ letterSpacing: x })} />}
      </div>
      {hide.has("style") ? null : (
        <div className={cx("flex items-center gap-4 text-ui-helper text-ui-secondary")}>
          <span className="flex items-center gap-2"><PillToggle label={`${label}: italic`} checked={!!v.italic} disabled={readOnly} onChange={(on) => set({ italic: on })} />Italic</span>
          <span className="flex items-center gap-2"><PillToggle label={`${label}: uppercase`} checked={!!v.uppercase} disabled={readOnly} onChange={(on) => set({ uppercase: on })} />Uppercase</span>
        </div>
      )}
    </div>
  );
}

export const typographyValue = z.object({
  preset: z.enum(Object.keys(TYPE_PRESETS) as [keyof typeof TYPE_PRESETS]).optional(),
  family: z.enum(FONT_FAMILIES).optional(),
  size: z.enum(FONT_SIZES).optional(),
  weight: z.union(FONT_WEIGHTS.map((w) => z.literal(w)) as unknown as [z.ZodLiteral<300>, z.ZodLiteral<400>]).optional(),
  lineHeight: z.enum(LINE_HEIGHTS).optional(),
  letterSpacing: z.enum(LETTER_SPACINGS).optional(),
  italic: z.boolean().optional(),
  uppercase: z.boolean().optional(),
}).nullable();

export const typographyField = defineField<TypographyValue | null, TypographyOptions>({
  type: "typography",
  label: "Typography",
  defaultValue: null,
  options: z.object({ hide: z.array(z.enum(["preset", "family", "size", "weight", "lineHeight", "letterSpacing", "style"])).optional(), sample: z.string().optional() }),
  value: typographyValue as never,
  render: TypographyInput,
});
