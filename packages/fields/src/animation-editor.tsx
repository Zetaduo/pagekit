"use client";
import { DEFAULT_ANIMATION, EASINGS, easingCss, parseBezier, type AnimationValue, type FieldRenderProps } from "@pagekitjs/core";
import { RotateCcw } from "lucide-react";
import { useEffect, useRef } from "react";
import { MOTION_REPLAY_EVENT, type AnimationOptions } from "./animation";
import { Slider } from "./builtin/number";
import { cx, iconButtonClass, MiniSelect, monoInputClass, PillToggle, Segmented, SubRow } from "./ui";

const PRESETS = [["none", "None"], ["fade-in", "Fade in"], ["fade-up", "Fade up"], ["fade-down", "Fade down"], ["zoom-in", "Zoom in"], ["slide-left", "Slide left"], ["slide-right", "Slide right"], ["blur-in", "Blur in"]] as const;
const TRIGGERS = [["load", "Load"], ["in-view", "In view"], ["scroll", "Scroll"]] as const;
const EASES = [["standard", "Standard"], ["out", "Ease out"], ["in-out", "Ease in-out"], ["linear", "Linear"], ["back", "Back"], ["custom", "Custom…"]] as const;
const HOVERS = [["none", "None"], ["lift", "Lift"], ["grow", "Grow"], ["glow", "Glow"], ["tilt", "Tilt"]] as const;
const TAPS = [["none", "None"], ["press", "Press"], ["shrink", "Shrink"]] as const;
const o = <T extends string>(l: readonly (readonly [T, string])[]) => l.map(([value, label]) => ({ value, label }));

/** Preview keyframes for the swatch (WAAPI; mirrors packages/blocks/src/motion.css). */
const FRAMES: Record<string, Keyframe> = {
  "fade-in": { opacity: 0 }, "fade-up": { opacity: 0, transform: "translateY(10px)" }, "fade-down": { opacity: 0, transform: "translateY(-10px)" },
  "zoom-in": { opacity: 0, transform: "scale(0.8)" }, "slide-left": { opacity: 0, transform: "translateX(14px)" }, "slide-right": { opacity: 0, transform: "translateX(-14px)" },
  "blur-in": { opacity: 0, filter: "blur(4px)" },
};
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

function MsCell({ label, aria, value, onChange, readOnly, max = 5000 }: { label: string; aria: string; value: number; onChange: (n: number) => void; readOnly?: boolean | undefined; max?: number }) {
  const set = (n: number) => onChange(Math.max(0, Math.min(max, Math.round(n))));
  return (
    <label className="relative block min-w-0">
      <span aria-hidden className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-ui-label text-ui-tertiary">{label}</span>
      <input inputMode="numeric" aria-label={aria} className={cx(monoInputClass, "pr-7 pl-12 text-right")} readOnly={readOnly} value={value}
        onKeyDown={(e) => { if (readOnly || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return; e.preventDefault(); set(value + (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 100 : 50)); }}
        onChange={(e) => { const n = Number(e.currentTarget.value); if (Number.isFinite(n)) set(n); }} />
      <span aria-hidden className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-ui-label text-ui-tertiary">ms</span>
    </label>
  );
}

/** Tiny curve preview for the easing (0..1 box, y may overshoot). */
function Curve({ easing }: { easing: string }) {
  const b = parseBezier(easing === "linear" ? "cubic-bezier(0,0,1,1)" : easing) ?? [0.16, 1, 0.3, 1];
  const y = (v: number) => 22 - v * 16;
  return (
    <svg viewBox="0 0 28 28" className="size-7 shrink-0 rounded-ui-sm bg-ui-sunken text-ui-accent" aria-hidden data-pk-curve="">
      <path d={`M6 ${y(0)} C${6 + b[0] * 16} ${y(b[1])} ${6 + b[2] * 16} ${y(b[3])} 22 ${y(1)}`} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
    </svg>
  );
}

export default function AnimationEditor({ field, name, value, onChange, readOnly }: FieldRenderProps<AnimationValue | null, AnimationOptions>) {
  const label = field.label ?? name;
  const v = { ...DEFAULT_ANIMATION, ...(value ?? {}) };
  const set = (patch: Partial<AnimationValue>) => onChange({ ...(value ?? { preset: "none" }), ...patch } as AnimationValue);
  const swatch = useRef<HTMLDivElement>(null);
  const custom = !(typeof v.easing === "string" && v.easing in EASINGS);
  const bez = parseBezier(v.easing) ?? [0.16, 1, 0.3, 1];

  const replay = () => {
    const el = swatch.current;
    const kf = FRAMES[v.preset];
    if (el && kf && !reduced() && typeof el.animate === "function") el.animate([kf, {}], { duration: Math.min(v.duration, 1500) || 1, easing: easingCss(v.easing), fill: "both" });
    if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(MOTION_REPLAY_EVENT, { detail: { name } }));
  };
  // Live preview: replay in the swatch and the canvas whenever the entrance changes (not on mount).
  const key = `${v.preset}|${v.duration}|${v.delay}|${v.easing}|${v.stagger}`;
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } replay(); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex flex-col gap-2" role="group" aria-label={label} data-pk-animation="">
      <div className="flex items-center gap-2">
        <div className="grid h-(--pagekit-ui-control-h) w-10 shrink-0 place-items-center overflow-hidden rounded-ui-sm bg-ui-sunken" aria-hidden>
          <div ref={swatch} className="size-3.5 rounded-ui-xs bg-ui-accent" data-pk-anim-swatch="" />
        </div>
        <div className="min-w-0 flex-1">
          <MiniSelect label={`${label}: effect`} value={v.preset} disabled={readOnly} options={o(PRESETS)} onChange={(preset) => set({ preset: preset ?? "none" })} />
        </div>
        <button type="button" className={cx(iconButtonClass, "size-7 shrink-0")} aria-label={`${label}: replay`} title="Replay" disabled={v.preset === "none"} onClick={replay} data-pk-anim-replay="">
          <RotateCcw size={14} strokeWidth={2} aria-hidden />
        </button>
      </div>
      {v.preset !== "none" ? (
        <>
          <Segmented size="md" label={`${label}: trigger`} value={v.trigger} disabled={readOnly} options={o(TRIGGERS)} onChange={(trigger) => set({ trigger })} />
          {v.trigger === "load" || v.trigger === "in-view" ? (
            <div className="grid grid-cols-2 gap-2">
              <MsCell label="Dur" aria={`${label}: duration`} value={v.duration} readOnly={readOnly} onChange={(duration) => set({ duration })} />
              <MsCell label="Delay" aria={`${label}: delay`} value={v.delay} readOnly={readOnly} onChange={(delay) => set({ delay })} />
            </div>
          ) : null}
          <div className="flex items-center gap-2">
            <Curve easing={easingCss(v.easing)} />
            <div className="min-w-0 flex-1">
              <MiniSelect label={`${label}: easing`} value={custom ? "custom" : v.easing} disabled={readOnly} options={o(EASES)}
                onChange={(e) => set({ easing: e === "custom" ? `cubic-bezier(${bez.join(", ")})` : (e ?? "out") })} />
            </div>
          </div>
          {custom ? (
            <div className="grid grid-cols-4 gap-1" data-pk-bezier="">
              {bez.map((n, i) => (
                <input key={i} inputMode="decimal" aria-label={`${label}: bezier ${["x1", "y1", "x2", "y2"][i]}`} className={cx(monoInputClass, "px-1.5 text-center")} readOnly={readOnly} defaultValue={n}
                  onBlur={(e) => { const x = Number(e.currentTarget.value); if (!Number.isFinite(x)) return; const next = [...bez]; next[i] = x; set({ easing: `cubic-bezier(${(parseBezier(`cubic-bezier(${next.join(",")})`) ?? bez).join(", ")})` }); }} />
              ))}
            </div>
          ) : null}
          {field.stagger ? (
            <SubRow label="Stagger"><MsCell label="Each" aria={`${label}: stagger`} value={v.stagger} max={1000} readOnly={readOnly} onChange={(stagger) => set({ stagger })} /></SubRow>
          ) : null}
        </>
      ) : null}
      {field.parallax ? (
        <SubRow label="Parallax">
          <div className="flex items-center gap-2">
            <Slider min={-100} max={100} step={5} label={`${label}: parallax`} disabled={readOnly} value={Math.round(v.parallax * 100)} onChange={(n) => set({ parallax: n / 100 })} />
            <span className="w-9 shrink-0 text-right font-ui-mono text-ui-label text-ui-secondary tabular-nums">{v.parallax.toFixed(2)}</span>
          </div>
        </SubRow>
      ) : null}
      {field.interactions === false ? null : (
        <>
          <SubRow label="Hover"><MiniSelect label={`${label}: hover`} value={v.hover} disabled={readOnly} options={o(HOVERS)} onChange={(hover) => set({ hover: hover ?? "none" })} /></SubRow>
          <SubRow label="Tap"><MiniSelect label={`${label}: tap`} value={v.tap} disabled={readOnly} options={o(TAPS)} onChange={(tap) => set({ tap: tap ?? "none" })} /></SubRow>
          {v.hover !== "none" || v.tap !== "none" ? (
            <span className="flex items-center gap-2 text-ui-label text-ui-secondary"><PillToggle label={`${label}: spring`} checked={v.spring} disabled={readOnly} onChange={(spring) => set({ spring })} />Spring physics</span>
          ) : null}
        </>
      )}
    </div>
  );
}
