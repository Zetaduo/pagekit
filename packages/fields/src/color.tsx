import { defineField } from "@pagekit/core";

/** Placeholder color field definition. The real UI (portal-aware popover) lands in Phase 2. */
export const colorField = defineField<string, { swatches?: string[] }>({
  type: "color",
  label: "Color",
  defaultValue: "#000000",
});

export function ColorInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <input
      type="color"
      className="h-8 w-12 rounded-pk-lg border border-pk-fg/20"
      value={value}
      onChange={(e) => onChange(e.currentTarget.value)}
    />
  );
}
