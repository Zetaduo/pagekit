"use client";
import { defineField, type FieldRenderProps } from "@pagekit/core";
import { useId, useRef, useState } from "react";
import { z } from "zod";
import { cx, helperClass, inputClass, Labeled, monoInputClass } from "./ui";

export interface ImageValue { src: string; alt?: string; width?: number; height?: number }
export interface ImageOptions { /** Show width/height inputs (default true). */ dimensions?: boolean }

export function ImageInput({ field, name, value, onChange, readOnly, ctx }: FieldRenderProps<ImageValue | null, ImageOptions>) {
  const id = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const upload = ctx.transport?.uploadAsset;
  const onFile = async (file: File | undefined) => {
    if (!file || !upload) return;
    setBusy(true);
    setError(null);
    try {
      const r = await upload(file);
      // Keep alt text the editor already typed; the asset's alt is only a suggestion.
      onChange({ ...r, alt: v.alt || r.alt || "" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };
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
      {upload && !readOnly ? (
        <div className="flex flex-col gap-1">
          <input ref={fileRef} type="file" accept="image/*" hidden aria-label={`${field.label ?? name} file`} onChange={(e) => void onFile(e.currentTarget.files?.[0])} />
          <button type="button" disabled={busy} onClick={() => fileRef.current?.click()}
            className="h-8 rounded-ui-sm border border-ui-border-input bg-ui-panel px-3 text-ui-body font-medium text-ui-text hover:border-ui-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent disabled:opacity-60">
            {busy ? "Uploading…" : v.src ? "Replace image" : "Upload image"}
          </button>
          {error ? <span role="alert" className={cx("text-ui-helper text-ui-danger")}>{error}</span> : null}
        </div>
      ) : null}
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
