"use client";
import { defineField, type FieldRenderProps } from "@pagekit/core";
import { useId } from "react";
import { z } from "zod";
import { helperClass, inputClass, Labeled, monoInputClass } from "./ui";

export interface ImageValue { src: string; alt?: string; width?: number; height?: number }
export interface ImageOptions { /** Show width/height inputs (default true). */ dimensions?: boolean }

export function ImageInput({ field, name, value, onChange, readOnly }: FieldRenderProps<ImageValue | null, ImageOptions>) {
  const id = useId();
  const v = value ?? { src: "" };
  const set = (patch: Partial<ImageValue>) => {
    const next = { ...v, ...patch };
    onChange(next.src ? next : null);
  };
  const num = (s: string) => (s === "" ? undefined : Math.max(0, Math.round(Number(s)) || 0));
  return (
    <div className="flex flex-col gap-3" data-pk-field="image">
      <div className="flex aspect-video items-center justify-center overflow-hidden rounded-ui-sm border border-ui-divider bg-ui-subtle">
        {v.src ? <img src={v.src} alt={v.alt ?? ""} className="size-full object-cover" /> : <span className={helperClass}>No image</span>}
      </div>
      <Labeled label="URL" htmlFor={`${id}-src`}>
        <input id={`${id}-src`} aria-label={`${field.label ?? name} URL`} className={inputClass} placeholder="https://…" value={v.src} readOnly={readOnly} onChange={(e) => set({ src: e.currentTarget.value.trim() })} />
      </Labeled>
      <Labeled label="Alt text" htmlFor={`${id}-alt`}>
        <input id={`${id}-alt`} className={inputClass} placeholder="Describe the image" value={v.alt ?? ""} readOnly={readOnly} onChange={(e) => set({ alt: e.currentTarget.value })} />
      </Labeled>
      {field.dimensions === false ? null : (
        <div className="grid grid-cols-2 gap-2">
          <Labeled label="W" htmlFor={`${id}-w`}>
            <input id={`${id}-w`} inputMode="numeric" className={monoInputClass} value={v.width ?? ""} readOnly={readOnly} onChange={(e) => set({ width: num(e.currentTarget.value) })} />
          </Labeled>
          <Labeled label="H" htmlFor={`${id}-h`}>
            <input id={`${id}-h`} inputMode="numeric" className={monoInputClass} value={v.height ?? ""} readOnly={readOnly} onChange={(e) => set({ height: num(e.currentTarget.value) })} />
          </Labeled>
        </div>
      )}
    </div>
  );
}

export const imageValue = z.object({ src: z.string().min(1), alt: z.string().optional(), width: z.number().int().nonnegative().optional(), height: z.number().int().nonnegative().optional() }).nullable();

export const imageField = defineField<ImageValue | null, ImageOptions>({
  type: "image",
  label: "Image",
  defaultValue: null,
  options: z.object({ dimensions: z.boolean().optional() }),
  value: imageValue,
  render: ImageInput,
});
