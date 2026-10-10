import { twMerge } from "tailwind-merge";

/** Merge class lists; later classes win (user `className` passthrough). Literal classes only (Tailwind scanner). */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return twMerge(parts.filter(Boolean).join(" "));
}

export const opts = <T extends string>(...values: readonly (readonly [T, string])[]) =>
  values.map(([value, label]) => ({ value, label }));

/** Token-scale options shared by blocks (literal class maps live next to each use). */
export type Size = "none" | "sm" | "md" | "lg" | "xl";
export const sizeOptions = opts<Size>(["none", "None"], ["sm", "S"], ["md", "M"], ["lg", "L"], ["xl", "XL"]);

export type Align = "left" | "center" | "right";
export const alignOptions = opts<Align>(["left", "Left"], ["center", "Center"], ["right", "Right"]);
export const textAlign: Record<Align, string> = { left: "text-left", center: "text-center", right: "text-right" };

export type Tone = "none" | "bg" | "muted" | "surface" | "primary" | "secondary";
export const toneOptions = opts<Tone>(["none", "None"], ["bg", "Page"], ["muted", "Muted"], ["surface", "Surface"], ["primary", "Primary"], ["secondary", "Secondary"]);
export const toneClass: Record<Tone, string> = {
  none: "",
  bg: "bg-pk-bg text-pk-fg",
  muted: "bg-pk-muted text-pk-fg",
  surface: "bg-pk-surface text-pk-fg",
  primary: "bg-pk-primary text-pk-primary-fg",
  secondary: "bg-pk-secondary text-pk-secondary-fg",
};

export const gapClass: Record<Size, string> = { none: "gap-0", sm: "gap-2", md: "gap-4", lg: "gap-8", xl: "gap-12" };

export const toggle = (label: string) =>
  ({ type: "radio" as const, label, options: [{ label: "On", value: true }, { label: "Off", value: false }] });

/** Values of the @pagekit/fields `image` / `link` field types (blocks only need the shapes). */
export interface ImageValue { src: string; alt?: string; width?: number; height?: number }
export interface LinkValue { href: string; target?: "_self" | "_blank" }

/** Host-injected components (e.g. next/image) via `<Render metadata={{ components: { Image } }}>`. */
export interface InjectedComponents {
  Image?: React.ComponentType<{ src: string; alt: string; width?: number; height?: number; className?: string; style?: React.CSSProperties }>;
  Link?: React.ComponentType<{ href: string; target?: string; className?: string; children?: React.ReactNode }>;
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const injected = (puck: any): InjectedComponents => (puck?.metadata?.components ?? {}) as InjectedComponents;
