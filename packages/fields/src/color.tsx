import { defineField, type FieldRenderProps } from "@pagekit/core";

export interface ColorOptions {
  swatches?: string[];
}

export function ColorInput({ field, name, value, onChange, readOnly }: FieldRenderProps<string, ColorOptions>) {
  return (
    <div className="flex items-center gap-2" data-pk-field="color">
      <input
        type="color"
        aria-label={field.label ?? name}
        className="h-8 w-12 rounded-pk-lg border border-pk-fg/20"
        value={value ?? "#000000"}
        disabled={readOnly}
        onChange={(e) => onChange(e.currentTarget.value)}
      />
      {field.swatches?.map((s) => (
        <button key={s} type="button" title={s} className="size-6 rounded-full" style={{ background: s }} onClick={() => onChange(s)} />
      ))}
    </div>
  );
}

/** Color field. The full portal-aware popover UI lands in Phase 2. */
export const colorField = defineField<string, ColorOptions>({
  type: "color",
  label: "Color",
  defaultValue: "#000000",
  render: ColorInput,
});
