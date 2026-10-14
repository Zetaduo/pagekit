"use client";
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, ArrowDown, ArrowRight, Crop, Eye, EyeOff, Square, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Icons for icon segmented controls (fields v2). A small static map (no dynamic lucide import, so the field bundle
 * stays small): options name one with `icon`, or common values (`left`, `center`, `hidden`…) get one automatically.
 */
export const SEGMENT_ICONS: Record<string, LucideIcon> = {
  "align-left": AlignLeft, "align-center": AlignCenter, "align-right": AlignRight, "align-justify": AlignJustify,
  "arrow-right": ArrowRight, "arrow-down": ArrowDown, eye: Eye, "eye-off": EyeOff, crop: Crop, square: Square,
};

/** Text-alignment style values that read best as icons. */
const BY_VALUE: Record<string, string> = {
  left: "align-left", center: "align-center", right: "align-right", justify: "align-justify",
  visible: "eye", hidden: "eye-off", clip: "crop", scroll: "square",
};

/** The icon for a segmented option: its own `icon`, or a well-known value when every option has one. */
export function segmentIcon(o: { value: unknown; icon?: string | undefined }, auto: boolean): ReactNode | null {
  const name = o.icon ?? (auto ? BY_VALUE[String(o.value)] : undefined);
  const Icon = name ? SEGMENT_ICONS[name] : undefined;
  return Icon ? <Icon size={15} strokeWidth={1.75} aria-hidden /> : null;
}

/** True when every option maps to a known icon (so the whole control renders icon-only). */
export function allIcons(options: ReadonlyArray<{ value: unknown; icon?: string | undefined }>): boolean {
  return options.length > 0 && options.every((o) => (o.icon ? !!SEGMENT_ICONS[o.icon] : !!BY_VALUE[String(o.value)]));
}
