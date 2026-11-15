import { defineComponent, type Slot } from "@pagekitjs/core";
import { buttonGroupSchema, buttonSchema } from "./actions.schema";
import { IconGlyph } from "./IconGlyph";
import { cn, gapClass, resolveHostLink, type LinkValue, type Size } from "./util";

type Variant = "primary" | "secondary" | "outline" | "ghost";
type BSize = "sm" | "md" | "lg";
const variant: Record<Variant, string> = {
  primary: "bg-pk-primary text-pk-primary-fg hover:opacity-90",
  secondary: "bg-pk-secondary text-pk-secondary-fg hover:opacity-90",
  outline: "border border-pk-border text-pk-fg hover:bg-pk-muted",
  ghost: "text-pk-fg hover:bg-pk-muted",
};
const bsize: Record<BSize, string> = { sm: "h-8 px-3 text-sm gap-1.5", md: "h-10 px-4 text-sm gap-2", lg: "h-12 px-6 text-base gap-2" };
const iconPx: Record<BSize, number> = { sm: 14, md: 16, lg: 18 };

export interface ButtonProps { label: string; href?: LinkValue | null; variant: Variant; size: BSize; icon?: string; fullWidth: boolean }
export const Button = defineComponent<ButtonProps>({
  ...buttonSchema as any,
  render: ({ label, href, variant: v, size, icon, fullWidth, puck }) => {
    const className = cn(
      "inline-flex items-center justify-center rounded-pk-md font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pk-primary",
      variant[v], bsize[size], fullWidth && "w-full",
    );
    const body = <>{icon ? <IconGlyph name={icon} size={iconPx[size]} /> : null}<span>{label}</span></>;
    // Rendered as <a> when href is set; host may inject its router Link (no framework import here).
    // Security review (Phase 7): same safe-href + rel rules as every other link (linkProps).
    const lp = resolveHostLink(href, puck);
    if (lp.href && !puck.isEditing) {
      const { href: linkHref, target, rel, title, Link } = lp;
      const linkProps = { href: linkHref, target, rel, title, className };
      return Link ? (
        <span ref={puck.dragRef} data-pk="Button" className={fullWidth ? "block" : "inline-block"}><Link {...linkProps}>{body}</Link></span>
      ) : (
        <a ref={puck.dragRef} data-pk="Button" {...linkProps}>{body}</a>
      );
    }
    return <button ref={puck.dragRef} data-pk="Button" type="button" className={className}>{body}</button>;
  },
});

type Justify = "start" | "center" | "end";
const justify: Record<Justify, string> = { start: "justify-start", center: "justify-center", end: "justify-end" };
export interface ButtonGroupProps { buttons: Slot; align: Justify; gap: Size }
export const ButtonGroup = defineComponent<ButtonGroupProps>({
  ...buttonGroupSchema as any,
  render: ({ buttons: Buttons, align, gap }) => (
    <div data-pk="ButtonGroup"><Buttons collisionAxis="x" className={cn("flex flex-wrap items-center", justify[align], gapClass[gap])} /></div>
  ),
});

export const actionBlocks = [Button, ButtonGroup];
