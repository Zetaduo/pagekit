"use client";
import { defineField, focalPosition, placeholderImageSrc, type FieldRenderProps, type FocalPoint, type MediaValue } from "@pagekitjs/core";
import { useId, useRef, useState } from "react";
import { z } from "zod";
import { useMediaPicker } from "./media";
import { cx, helperClass, inputClass, Labeled, monoInputClass } from "./ui";

export type ImageValue = MediaValue;
export interface ImageOptions {
  /** Show width/height inputs (default true). */
  dimensions?: boolean;
  /** Focal point picker on the preview (default true): blocks crop around it (`object-position`). */
  focal?: boolean;
  /** Empty preview shows a placeholder image from `ctx.placeholderImage` (default true; false = "No image" text). */
  placeholder?: boolean;
}

const clamp01 = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 100) / 100;

/** Click/drag on the preview to set the focal point; arrow keys nudge it (Shift = 10%). */
export function FocalPicker({ src, alt, focal, onChange, disabled, label }: { src: string; alt: string; focal: FocalPoint | undefined; onChange: (f: FocalPoint) => void; disabled?: boolean; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const f = focal ?? { x: 0.5, y: 0.5 };
  const at = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    if (!r.width || !r.height) return;
    onChange({ x: clamp01((e.clientX - r.left) / r.width), y: clamp01((e.clientY - r.top) / r.height) });
  };
  return (
    <div ref={box} className="relative aspect-video overflow-hidden rounded-ui-sm border border-ui-divider bg-ui-subtle"
      onPointerDown={(e) => { if (disabled) return; e.currentTarget.setPointerCapture?.(e.pointerId); at(e); }}
      onPointerMove={(e) => { if (!disabled && e.buttons === 1) at(e); }}>
      <img src={src} alt={alt} draggable={false} className="pointer-events-none size-full object-cover select-none" style={{ objectPosition: focalPosition(focal) }} />
      <button type="button" role="slider" aria-label={`${label}: focal point`} aria-valuetext={`${Math.round(f.x * 100)}% × ${Math.round(f.y * 100)}%`} aria-valuenow={Math.round(f.x * 100)} aria-valuemin={0} aria-valuemax={100}
        disabled={disabled} data-pk-focal=""
        onKeyDown={(e) => {
          const step = e.shiftKey ? 0.1 : 0.01;
          const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
          if (!d) return;
          e.preventDefault();
          onChange({ x: clamp01(f.x + d[0]!), y: clamp01(f.y + d[1]!) });
        }}
        className="absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-ui-full border-2 border-white bg-ui-accent/70 shadow-[0_0_0_1px_rgb(0_0_0/0.35),0_1px_4px_rgb(0_0_0/0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent"
        style={{ left: `${f.x * 100}%`, top: `${f.y * 100}%` }} />
    </div>
  );
}

export function ImageInput({ field, name, value, onChange, readOnly, ctx }: FieldRenderProps<ImageValue | null, ImageOptions>) {
  const id = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const media = ctx.transport?.media;
  const { pick, modal } = useMediaPicker(media, ctx.portalContainer);
  const choose = async () => {
    const [it] = (await pick({ accept: ["image/"], ...(field.focal === false ? { focal: false } : {}) })) ?? [];
    if (!it) return;
    // The library's alt/focal are defaults; keep alt the editor already typed for this placement.
    onChange({ src: it.src, alt: v.alt || it.alt || "", ...(it.width ? { width: it.width } : {}), ...(it.height ? { height: it.height } : {}), ...(it.focal ? { focal: it.focal } : {}), mediaId: it.id });
  };
  // With a media library the modal replaces the bare upload button (#22/#23). The bare button only remains for
  // contexts without a library (raw Puck, custom field hosts); the editor always provides one.
  const upload = media ? undefined : ctx.transport?.uploadAsset;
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
  const emptySrc = field.placeholder === false ? null : placeholderImageSrc(ctx.placeholderImage, { width: 640, height: 360, text: "Image" }, true);
  const num = (s: string) => (s === "" ? undefined : Math.max(0, Math.round(Number(s)) || 0));
  return (
    <div className="flex flex-col gap-3" data-pk-field="image">
      {v.src && field.focal !== false ? (
        <FocalPicker src={v.src} alt={v.alt ?? ""} focal={v.focal} disabled={readOnly} label={field.label ?? name} onChange={(focal) => set({ focal })} />
      ) : (
        <div className="flex aspect-video items-center justify-center overflow-hidden rounded-ui-sm border border-ui-divider bg-ui-subtle">
          {v.src ? <img src={v.src} alt={v.alt ?? ""} className="size-full object-cover" /> : emptySrc ? <img src={emptySrc} alt="Placeholder image" data-pk-placeholder="" className="size-full object-cover" /> : <span className="text-ui-helper text-ui-secondary">No image</span>}
        </div>
      )}
      {v.src && field.focal !== false && v.focal ? (
        <div className="-mt-1 flex items-center justify-between">
          <span className={helperClass} data-pk-focal-value="">Focal {Math.round(v.focal.x * 100)}% × {Math.round(v.focal.y * 100)}%</span>
          {!readOnly ? <button type="button" className="text-ui-helper font-medium text-ui-accent-text hover:underline" onClick={() => { const { focal: _f, ...rest } = v; onChange(rest.src ? rest : null); }}>Center</button> : null}
        </div>
      ) : null}
      {media && !readOnly ? (
        <button type="button" onClick={() => void choose()} data-pk-media-open=""
          className="h-8 rounded-ui-sm border border-ui-border-input bg-ui-panel px-3 text-ui-body font-medium text-ui-text hover:border-ui-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent">
          {v.src ? "Replace image" : "Choose image"}
        </button>
      ) : null}
      {modal}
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
        <input id={`${id}-src`} aria-label={`${field.label ?? name} URL`} className={inputClass} placeholder="https://…" value={v.src} readOnly={readOnly} onChange={(e) => { const { mediaId: _m, ...rest } = v; const next = { ...rest, src: e.currentTarget.value.trim() }; onChange(next.src ? next : null); }} />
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

export const imageValue = z.object({
  src: z.string().min(1), alt: z.string().optional(), width: z.number().int().nonnegative().optional(), height: z.number().int().nonnegative().optional(),
  focal: z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }).optional(),
  mediaId: z.string().optional(),
}).nullable();

export const imageField = defineField<ImageValue | null, ImageOptions>({
  type: "image",
  label: "Image",
  defaultValue: null,
  options: z.object({ dimensions: z.boolean().optional(), focal: z.boolean().optional(), placeholder: z.boolean().optional() }),
  value: imageValue,
  render: ImageInput,
});
