import { ANIMATION_PRESETS, ANIMATION_TRIGGERS, EASINGS, HOVER_EFFECTS, TAP_EFFECTS } from "@pagekitjs/core/animation";
import { defineFieldSchema } from "@pagekitjs/core/schema";
import { z } from "zod";

export interface AnimationOptions {
  /** Show the stagger control (blocks that animate their items one by one). Default false. */
  stagger?: boolean;
  /** Show the parallax control (blocks with a media layer). Default false. */
  parallax?: boolean;
  /** Show hover/tap micro-interactions. Default true. */
  interactions?: boolean;
}

const ms = z.number().int().min(0).max(5000);
export const animationValue = z.object({
  preset: z.enum(ANIMATION_PRESETS),
  trigger: z.enum(ANIMATION_TRIGGERS).optional(),
  duration: ms.optional(),
  delay: ms.optional(),
  easing: z.union([z.enum(Object.keys(EASINGS) as [keyof typeof EASINGS]), z.string().regex(/^cubic-bezier\([-\d.,\s]+\)$/)]).optional(),
  stagger: z.number().int().min(0).max(1000).optional(),
  parallax: z.number().min(-1).max(1).optional(),
  hover: z.enum(HOVER_EFFECTS).optional(),
  tap: z.enum(TAP_EFFECTS).optional(),
  spring: z.boolean().optional(),
}).nullable();

export const animationFieldSchema = defineFieldSchema({
  type: "animation",
  label: "Animation",
  defaultValue: null,
  options: z.object({ stagger: z.boolean().optional(), parallax: z.boolean().optional(), interactions: z.boolean().optional() }),
  value: animationValue,
});
