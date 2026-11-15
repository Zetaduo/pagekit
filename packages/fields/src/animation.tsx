"use client";
import { defineField, type AnimationValue, type FieldRenderProps } from "@pagekitjs/core";
import { lazy, Suspense } from "react";
import { animationFieldSchema, animationValue, type AnimationOptions } from "./animation.schema";
import { helperClass } from "./ui";

export type { AnimationValue };
export { animationValue };
export type { AnimationOptions };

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

/**
 * `animation` field (#27): entrance preset, trigger (load / in view / scroll), duration, delay, easing (presets or a
 * cubic-bezier editor), optional stagger and parallax, hover/tap micro-interactions and a replay button.
 * Blocks apply the value with `animationAttrs()` from `@pagekitjs/core` (CSS only, server-safe).
 */
export const animationField = defineField<AnimationValue | null, AnimationOptions>({ ...animationFieldSchema, render: AnimationInput });
