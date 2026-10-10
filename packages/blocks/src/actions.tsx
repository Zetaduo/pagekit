import { defineComponent, isSafeHref, linkProps, type Slot } from "@pagekitjs/core";
import { IconGlyph } from "./IconGlyph";
import { cn, gapClass, injected, opts, sizeOptions, toggle, type LinkValue, type Size } from "./util";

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
  name: "Button",
  category: "actions",
  icon: "mouse-pointer-click",
  keywords: ["cta", "link"],
  inline: true,
  fields: {
    label: { type: "text", contentEditable: true },
    href: { type: "link", label: "Link" } as never,
    variant: { type: "select", options: opts<Variant>(["primary", "Primary"], ["secondary", "Secondary"], ["outline", "Outline"], ["ghost", "Ghost"]) },
    size: { type: "radio", options: opts<BSize>(["sm", "S"], ["md", "M"], ["lg", "L"]) },
    icon: { type: "icon" } as never,
    fullWidth: toggle("Full width"),
  },
  defaultProps: { label: "Get started", href: null, variant: "primary", size: "md", fullWidth: false },
  render: ({ label, href, variant: v, size, icon, fullWidth, puck }) => {
    const className = cn(
      "inline-flex items-center justify-center rounded-pk-md font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pk-primary",
      variant[v], bsize[size], fullWidth && "w-full",
    );
    const body = <>{icon ? <IconGlyph name={icon} size={iconPx[size]} /> : null}<span>{label}</span></>;
    // Rendered as <a> when href is set; host may inject its router Link (no framework import here).
    // Security review (Phase 7): same safe-href + rel rules as every other link (linkProps).
    const lp = linkProps(href);
    if (lp.href && !puck.isEditing) {
      const { Link } = injected(puck);
      return Link ? (
        <span ref={puck.dragRef} data-pk="Button" className={fullWidth ? "block" : "inline-block"}><Link {...lp} href={lp.href} className={className}>{body}</Link></span>
      ) : (
        <a ref={puck.dragRef} data-pk="Button" {...lp} className={className}>{body}</a>
      );
    }
    return <button ref={puck.dragRef} data-pk="Button" type="button" className={className}>{body}</button>;
  },
});

type Justify = "start" | "center" | "end";
const justify: Record<Justify, string> = { start: "justify-start", center: "justify-center", end: "justify-end" };
export interface ButtonGroupProps { buttons: Slot; align: Justify; gap: Size }
export const ButtonGroup = defineComponent<ButtonGroupProps>({
  name: "ButtonGroup",
  label: "Button group",
  category: "actions",
  icon: "rectangle-ellipsis",
  fields: {
    buttons: { type: "slot", allow: ["Button"] },
    align: { type: "radio", options: opts<Justify>(["start", "Start"], ["center", "Center"], ["end", "End"]) },
    gap: { type: "select", options: sizeOptions },
  },
  defaultProps: {
    buttons: [
      { type: "Button", props: { id: "", label: "Primary", variant: "primary", size: "md", fullWidth: false, href: null } },
      { type: "Button", props: { id: "", label: "Secondary", variant: "outline", size: "md", fullWidth: false, href: null } },
    ],
    align: "start",
    gap: "sm",
  },
  render: ({ buttons: Buttons, align, gap }) => (
    <div data-pk="ButtonGroup"><Buttons collisionAxis="x" className={cn("flex flex-wrap items-center", justify[align], gapClass[gap])} /></div>
  ),
});

export const actionBlocks = [Button, ButtonGroup];
