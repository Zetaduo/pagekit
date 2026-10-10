"use client";
import { DynamicIcon, iconNames, type IconName } from "lucide-react/dynamic.mjs"; // explicit file: no exports map in lucide-react
import { Type } from "lucide-react";

/** Manifest-driven icon (`icon: "heading"` → lucide), falling back to Type (replaces the legacy hard-coded map). */
export function ComponentIcon({ name, size = 16 }: { name?: string | undefined; size?: number }) {
  if (name && (iconNames as readonly string[]).includes(name)) {
    return <DynamicIcon name={name as IconName} size={size} strokeWidth={1.5} aria-hidden fallback={() => <Type size={size} strokeWidth={1.5} aria-hidden />} />;
  }
  return <Type size={size} strokeWidth={1.5} aria-hidden />;
}
