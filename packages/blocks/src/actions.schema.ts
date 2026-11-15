import { defineComponentSchema } from "@pagekitjs/core/schema";
import { opts, sizeOptions, toggle } from "./schema-options";

export const buttonSchema = defineComponentSchema({
  name: "Button",
  category: "actions",
  icon: "mouse-pointer-click",
  keywords: ["cta", "link"],
  inline: true,
  fields: {
    label: { type: "text", contentEditable: true },
    href: { type: "link", label: "Link" },
    variant: { type: "select", options: opts(["primary", "Primary"], ["secondary", "Secondary"], ["outline", "Outline"], ["ghost", "Ghost"]) },
    size: { type: "radio", options: opts(["sm", "S"], ["md", "M"], ["lg", "L"]) },
    icon: { type: "icon" },
    fullWidth: toggle("Full width"),
  },
  defaultProps: { label: "Get started", href: null, variant: "primary", size: "md", fullWidth: false },
});

export const buttonGroupSchema = defineComponentSchema({
  name: "ButtonGroup",
  label: "Button group",
  category: "actions",
  icon: "rectangle-ellipsis",
  fields: {
    buttons: { type: "slot", allow: ["Button"] },
    align: { type: "radio", options: opts(["start", "Start"], ["center", "Center"], ["end", "End"]) },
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
});

export const actionSchemas = [buttonSchema, buttonGroupSchema];
