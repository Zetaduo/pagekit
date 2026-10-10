"use client";
import { DynamicIcon, iconNames, type IconName } from "lucide-react/dynamic.mjs"; // explicit file: lucide-react has no exports map, so the bare subpath fails in Node ESM

/**
 * Client island: lucide icons load lazily by name so the block library never bundles all ~1,600 icons.
 * Server output is an empty, sized placeholder (no layout shift); the glyph appears after hydration.
 */
export function IconGlyph({ name, size = 20, className }: { name: string; size?: number; className?: string }) {
  if (!(iconNames as readonly string[]).includes(name)) return <span aria-hidden className={className} style={{ display: "inline-block", width: size, height: size }} />;
  return (
    <DynamicIcon
      name={name as IconName}
      size={size}
      className={className}
      aria-hidden
      fallback={() => <span aria-hidden className={className} style={{ display: "inline-block", width: size, height: size }} />}
    />
  );
}
