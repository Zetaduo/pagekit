"use client";
import { ANIMATION_PRESETS, ANIMATION_TRIGGERS, defineField, EASINGS, HOVER_EFFECTS, TAP_EFFECTS, type AnimationValue, type FieldRenderProps } from "@pagekitjs/core";
import { lazy, Suspense } from "react";
import { z } from "zod";
import { helperClass } from "./ui";

export type { AnimationValue };
export interface AnimationOptions {
  /** Show the stagger control (blocks that animate their items one by one). Default false. */
  stagger?: boolean;
  /** Show the parallax control (blocks with a media layer). Default false. */
  parallax?: boolean;
  /** Show hover/tap micro-interactions. Default true. */
  interactions?: boolean;
}

/** Event the field dispatches on `window` to replay the selected block's animation in the editor canvas. */
export const MOTION_REPLAY_EVENT = "pagekit:motion-replay";

// The controls are a lazy chunk (fields eager size budget).
const AnimationEditor = lazy(() => import("./animation-editor"));

export function AnimationInput(p: FieldRenderProps<AnimationValue | null, AnimationOptions>) {
  return (
    <div data-pk-field="animation">
      <Suspense fallback={<div className="h-16 rounded-ui-sm bg-ui-sunken p-2"><span className={helperClass}>Loading…</span></div>}>
        <AnimationEditor {...p} />
      </Suspense>
    </div>
  );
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

/**
 * `animation` field (#27): entrance preset, trigger (load / in view / scroll), duration, delay, easing (presets or a
 * cubic-bezier editor), optional stagger and parallax, hover/tap micro-interactions and a replay button.
 * Blocks apply the value with `animationAttrs()` from `@pagekitjs/core` (CSS only, server-safe).
 */
export const animationField = defineField<AnimationValue | null, AnimationOptions>({
  type: "animation",
  label: "Animation",
  defaultValue: null,
  options: z.object({ stagger: z.boolean().optional(), parallax: z.boolean().optional(), interactions: z.boolean().optional() }),
  value: animationValue,
  render: AnimationInput,
});
