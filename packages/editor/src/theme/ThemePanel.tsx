"use client";
import {
  COLOR_TOKENS, CONTRAST_PAIRS, contrastRatio, DEFAULT_THEME, parseTheme, THEME_PRESETS, ThemeSchema, themeToJson,
  type Theme, type ThemeColorToken, type ThemeMode,
} from "@pagekitjs/core";
import { helperClass, inputClass, MiniSelect, Modal, monoInputClass, Segmented } from "@pagekitjs/fields";
import { Download, RotateCcw, Upload } from "lucide-react";
import { createUsePuck } from "@puckeditor/core";
import { useUiState } from "../ui-state";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useEditor } from "../context";
import { usePortalContainer } from "../portal";
import { Button, cx, SectionHeader } from "../shell/ui";
import { useSiteTheme } from "./state";

const usePuck = createUsePuck();

/* Theme tab (Phase 6c, DESIGN.md §panels): edits the site theme live (canvas preview through render metadata). */

const COLOR_LABEL: Record<ThemeColorToken, string> = {
  primary: "Primary", "primary-fg": "On primary", secondary: "Secondary", "secondary-fg": "On secondary", accent: "Accent",
  bg: "Background", fg: "Text", muted: "Muted", "muted-fg": "Muted text", surface: "Surface", border: "Border",
};
const FONT_STACKS = {
  sans: [
    { value: "ui-sans-serif, system-ui, sans-serif", label: "System sans" },
    { value: "Inter, ui-sans-serif, system-ui, sans-serif", label: "Inter" },
    { value: "\"Helvetica Neue\", Helvetica, Arial, sans-serif", label: "Helvetica" },
    { value: "\"Segoe UI\", Roboto, Ubuntu, sans-serif", label: "Segoe / Roboto" },
  ],
  serif: [
    { value: "ui-serif, Georgia, serif", label: "System serif" },
    { value: "Georgia, \"Times New Roman\", serif", label: "Georgia" },
    { value: "Charter, \"Bitstream Charter\", Cambria, serif", label: "Charter" },
    { value: "\"Iowan Old Style\", Palatino, serif", label: "Old style" },
  ],
  mono: [
    { value: "ui-monospace, SFMono-Regular, Menlo, monospace", label: "System mono" },
    { value: "\"JetBrains Mono\", ui-monospace, monospace", label: "JetBrains Mono" },
    { value: "\"Courier New\", Courier, monospace", label: "Courier" },
  ],
} as const;

/** The preset a theme derives from (reset targets): by name, else Default. */
export const baseOf = (t: Theme): Theme => Object.values(THEME_PRESETS).find((p) => p.name === t.name) ?? DEFAULT_THEME;

type Path = (string | number)[];
const get = (o: unknown, p: Path): unknown => p.reduce<unknown>((a, k) => (a as Record<string | number, unknown>)?.[k], o);
const set = <T,>(o: T, p: Path, v: unknown): T => {
  if (!p.length) return v as T;
  const [k, ...rest] = p;
  const copy = { ...(o as Record<string | number, unknown>) };
  copy[k!] = set(copy[k!], rest, v);
  return copy as T;
};

function Row({ label, children, onReset, htmlFor }: { label: string; children: ReactNode; onReset?: (() => void) | undefined; htmlFor?: string }) {
  return (
    <div className="flex min-h-8 items-center gap-1.5 pr-2 pl-4" data-pk-theme-row={label}>
      <label htmlFor={htmlFor} className="w-[76px] shrink-0 truncate text-ui-label text-ui-secondary">{label}</label>
      <div className="flex min-w-0 flex-1 items-center gap-1.5">{children}</div>
      <span className="flex w-5 shrink-0 justify-center">
        {onReset ? (
          <button type="button" onClick={onReset} aria-label={`Reset ${label}`} title="Reset to preset" className="rounded-ui-sm p-1 text-ui-tertiary hover:bg-ui-subtle hover:text-ui-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent">
            <RotateCcw size={12} strokeWidth={1.75} />
          </button>
        ) : null}
      </span>
    </div>
  );
}

/** A text token committed only when the resulting theme validates (bad drafts stay local, flagged). */
function TokenText({ path, label, mono = true, type = "text" }: { path: Path; label: string; mono?: boolean; type?: "text" | "number" }) {
  const { theme, setTheme } = useSiteTheme();
  const id = useId();
  const value = get(theme, path);
  const base = get(baseOf(theme), path);
  const [draft, setDraft] = useState<string | null>(null);
  const [bad, setBad] = useState<string>();
  const commit = (raw: string) => {
    const v = type === "number" ? Number(raw) : raw.trim();
    const next = set(theme, path, v);
    const r = ThemeSchema.safeParse(next);
    if (!r.success) { setBad(r.error.issues[0]?.message); return; }
    setBad(undefined);
    setDraft(null);
    setTheme(next);
  };
  return (
    <Row label={label} htmlFor={id} onReset={value !== base ? () => { setDraft(null); setBad(undefined); setTheme(set(theme, path, base)); } : undefined}>
      <input
        id={id}
        type={type}
        className={cx(mono ? monoInputClass : inputClass, "h-7", bad && "border-ui-danger")}
        aria-invalid={bad ? true : undefined}
        title={bad}
        value={draft ?? String(value ?? "")}
        onChange={(e) => { setDraft(e.target.value); commit(e.target.value); }}
        onBlur={() => { setDraft(null); setBad(undefined); }}
      />
    </Row>
  );
}

function ColorRow({ mode, token }: { mode: ThemeMode; token: ThemeColorToken }) {
  const { theme, setTheme } = useSiteTheme();
  const id = useId();
  const value = theme.colors[mode][token];
  const base = baseOf(theme).colors[mode][token];
  const [draft, setDraft] = useState<string | null>(null);
  const put = (v: string) => setTheme((t) => set(t, ["colors", mode, token], v.toLowerCase()));
  const label = COLOR_LABEL[token];
  return (
    <Row label={label} htmlFor={id} onReset={value.toLowerCase() !== base.toLowerCase() ? () => { setDraft(null); put(base); } : undefined}>
      <span className="relative size-7 shrink-0 overflow-hidden rounded-ui-sm shadow-[inset_0_0_0_1px_var(--pagekit-ui-border-input)]" style={{ background: value }} data-pk-swatch={token}>
        <input type="color" aria-label={`${label} colour picker`} value={value} onChange={(e) => { setDraft(null); put(e.target.value); }} className="absolute inset-0 size-full cursor-pointer opacity-0" />
      </span>
      <input
        id={id}
        className={cx(monoInputClass, "h-7 px-2 text-[12px] uppercase", draft !== null && !/^#[0-9a-f]{6}$/i.test(draft) && "border-ui-danger")}
        spellCheck={false}
        value={draft ?? value}
        onChange={(e) => {
          const v = e.target.value.startsWith("#") ? e.target.value : `#${e.target.value}`;
          setDraft(v);
          if (/^#[0-9a-f]{6}$/i.test(v)) put(v);
        }}
        onBlur={() => setDraft(null)}
      />
    </Row>
  );
}

function Section({ title, children, defaultOpen = true }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useUiState(`theme.section.${title}`, defaultOpen);
  return (
    <section className="border-b border-ui-divider pb-1" data-pk-theme-section={title}>
      <SectionHeader open={open} onToggle={() => setOpen(!open)}>{title}</SectionHeader>
      {open ? <div className="flex flex-col gap-1 pb-2">{children}</div> : null}
    </section>
  );
}

function Contrast({ mode }: { mode: ThemeMode }) {
  const { theme } = useSiteTheme();
  return (
    <ul className="mx-4 mt-1 flex flex-col gap-1 rounded-ui-md border border-ui-divider p-2" aria-label="Contrast checks" data-pk-contrast="">
      {CONTRAST_PAIRS.map(([fg, bg]) => {
        const r = contrastRatio(theme.colors[mode][fg], theme.colors[mode][bg]);
        const ok = r >= 4.5;
        return (
          <li key={`${fg}/${bg}`} className="flex items-center gap-2 text-ui-helper">
            <span className="flex h-5 w-7 items-center justify-center rounded-ui-sm text-[11px] font-semibold" style={{ background: theme.colors[mode][bg], color: theme.colors[mode][fg], boxShadow: "inset 0 0 0 1px var(--pagekit-ui-border-input)" }}>Aa</span>
            <span className="flex-1 truncate font-ui-mono text-[11px] text-ui-secondary" title={`${COLOR_LABEL[fg]} on ${COLOR_LABEL[bg].toLowerCase()}`}>{fg} / {bg}</span>
            <span className="font-ui-mono text-ui-tertiary">{r.toFixed(2)}</span>
            <span className={cx("rounded-ui-sm px-1.5 text-[11px] font-medium", ok ? "text-ui-success shadow-[inset_0_0_0_1px_currentColor]" : "text-ui-danger shadow-[inset_0_0_0_1px_currentColor]")} data-pk-contrast-result={ok ? "pass" : "fail"}>{ok ? "AA" : "Fail"}</span>
          </li>
        );
      })}
    </ul>
  );
}

function Status() {
  const { status, error, persistent, reload } = useSiteTheme();
  const text: Record<string, string> = { loading: "Loading theme…", saving: "Saving…", saved: "Saved", idle: "Up to date", error: `Couldn't save${error ? `: ${error}` : ""}`, conflict: "Changed elsewhere", local: "Not saved (export to keep it)" };
  return (
    <p className={cx(helperClass, "flex items-center gap-2", (status === "error" || status === "conflict") && "text-ui-danger")} role="status" data-pk-theme-status={status}>
      {persistent || status === "local" ? text[status] : null}
      {status === "conflict" ? <button type="button" className="underline" onClick={reload}>Reload</button> : null}
    </p>
  );
}

function ImportExport() {
  const { theme, setTheme } = useSiteTheme();
  const container = usePortalContainer();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string>();
  const [copied, setCopied] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const apply = (raw: string) => {
    try { setTheme(parseTheme(raw)); setErr(undefined); setOpen(false); setText(""); } catch (e) { setErr((e as Error).message); }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([themeToJson(theme)], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `${theme.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "theme"}.theme.json` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };
  return (
    <>
      <div className="flex gap-1.5">
        <Button className="h-7 flex-1 gap-1.5 px-2 text-ui-label" onClick={download}><Download size={13} strokeWidth={1.75} />Export</Button>
        <Button className="h-7 flex-1 gap-1.5 px-2 text-ui-label" onClick={() => { setErr(undefined); setOpen(true); }}><Upload size={13} strokeWidth={1.75} />Import</Button>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Import theme" container={container} width={480}
        footer={<>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => apply(text)} disabled={!text.trim()}>Import JSON</Button>
        </>}>
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Button className="h-7 px-2 text-ui-label" onClick={() => file.current?.click()}>Choose file…</Button>
            <Button className="h-7 px-2 text-ui-label" onClick={async () => { await navigator.clipboard?.writeText(themeToJson(theme)); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? "Copied" : "Copy current JSON"}</Button>
            <input ref={file} type="file" accept="application/json,.json" hidden data-pk-theme-file="" onChange={async (e) => { const f = e.target.files?.[0]; if (f) apply(await f.text()); e.target.value = ""; }} />
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="text-ui-label font-medium text-ui-secondary">Or paste theme JSON</span>
            <textarea className={cx(monoInputClass, "h-48 resize-y py-2 text-[12px] leading-5")} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} placeholder='{ "schemaVersion": 1, … }' />
          </label>
          {err ? <pre role="alert" className="max-h-32 overflow-auto rounded-ui-sm bg-ui-danger/10 p-2 font-ui-mono text-[11px] whitespace-pre-wrap text-ui-danger">{err}</pre> : null}
        </div>
      </Modal>
    </>
  );
}

/** The Colors section edits the light or dark set and previews that set in the canvas while the tab is open. */
export function ThemePanel() {
  const { theme, setTheme, previewMode, setPreviewMode } = useSiteTheme();
  const page = usePuck((s) => (s.appState.data.root?.props as { theme?: ThemeMode } | undefined)?.theme);
  const mode: ThemeMode = previewMode ?? page ?? "light";
  const onModeChange = (m: ThemeMode) => setPreviewMode(m);
  useEffect(() => () => setPreviewMode(null), [setPreviewMode]);
  const { strings: t } = useEditor();
  const presetKey = Object.entries(THEME_PRESETS).find(([, p]) => p.name === theme.name)?.[0];
  const typo = (k: "sans" | "serif" | "mono") => {
    const opts = FONT_STACKS[k].some((o) => o.value === theme.typography[k]) ? FONT_STACKS[k] : [...FONT_STACKS[k], { value: theme.typography[k], label: "Custom" }];
    const base = baseOf(theme).typography[k];
    return (
      <Row label={{ sans: "Sans", serif: "Serif", mono: "Mono" }[k]} onReset={theme.typography[k] !== base ? () => setTheme(set(theme, ["typography", k], base)) : undefined}>
        <div className="flex-1"><MiniSelect label={`${k} font`} value={theme.typography[k]} options={opts} onChange={(v) => v && setTheme(set(theme, ["typography", k], v))} /></div>
      </Row>
    );
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col" data-pk-panel="theme">
      <div className="flex flex-col gap-2 border-b border-ui-divider px-4 py-3">
        <div className="flex items-center justify-between">
          <h2 className="text-ui-title font-medium text-ui-text">{t["pagekit.tabs.theme"]}</h2>
          <Status />
        </div>
        <MiniSelect
          label="Preset"
          placeholder="Custom"
          value={presetKey}
          options={Object.entries(THEME_PRESETS).map(([k, p]) => ({ value: k, label: p.name }))}
          onChange={(k) => k && setTheme(structuredClone(THEME_PRESETS[k]!))}
        />
        <ImportExport />
      </div>
      <div className="pk-scroll min-h-0 flex-1 overflow-y-auto">
        <Section title="Colors">
          <div className="px-4 pb-1"><Segmented size="sm" label="Colour mode" value={mode} onChange={onModeChange} options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} /></div>
          {COLOR_TOKENS.map((k) => <ColorRow key={`${mode}-${k}`} mode={mode} token={k} />)}
          <Contrast mode={mode} />
        </Section>
        <Section title="Typography">
          <div className="mx-4 mb-1 rounded-ui-md border border-ui-divider px-3 py-2" style={{ fontFamily: theme.typography[theme.typography.heading] }} data-pk-type-sample="">
            <div style={{ fontWeight: theme.typography.headingWeight, fontSize: 20, lineHeight: 1.2 }}>Heading Aa</div>
            <div style={{ fontFamily: theme.typography.sans, fontSize: theme.typography.baseSize, opacity: 0.75 }}>The quick brown fox</div>
          </div>
          {typo("sans")}{typo("serif")}{typo("mono")}
          <Row label="Headings" onReset={theme.typography.heading !== baseOf(theme).typography.heading ? () => setTheme(set(theme, ["typography", "heading"], baseOf(theme).typography.heading)) : undefined}>
            <Segmented size="sm" label="Heading family" value={theme.typography.heading} onChange={(v) => setTheme(set(theme, ["typography", "heading"], v))} options={[{ value: "sans", label: "Sans" }, { value: "serif", label: "Serif" }, { value: "mono", label: "Mono" }]} />
          </Row>
          <Row label="Weight" onReset={theme.typography.headingWeight !== baseOf(theme).typography.headingWeight ? () => setTheme(set(theme, ["typography", "headingWeight"], baseOf(theme).typography.headingWeight)) : undefined}>
            <div className="flex-1"><MiniSelect label="Heading weight" value={theme.typography.headingWeight} options={[500, 600, 700, 800].map((w) => ({ value: w, label: { 500: "Medium", 600: "Semibold", 700: "Bold", 800: "Extra bold" }[w]! }))} onChange={(v) => v && setTheme(set(theme, ["typography", "headingWeight"], v))} /></div>
          </Row>
          <TokenText path={["typography", "baseSize"]} label="Base size (px)" type="number" />
        </Section>
        <Section title="Spacing & radius" defaultOpen={false}>
          <Row label="Unit" onReset={theme.spacing.unit !== baseOf(theme).spacing.unit ? () => setTheme(set(theme, ["spacing", "unit"], baseOf(theme).spacing.unit)) : undefined}>
            <Segmented size="sm" label="Spacing unit" value={theme.spacing.unit} onChange={(v) => setTheme(set(theme, ["spacing", "unit"], v))} options={[3, 4, 5, 6].map((u) => ({ value: u, label: `${u}px` }))} />
          </Row>
          <div className="mx-4 flex items-end gap-1 py-1" aria-hidden data-pk-space-scale="">
            {[1, 2, 4, 6, 8, 12, 16].map((s) => <span key={s} className="rounded-[2px] bg-ui-accent/70" style={{ width: 6, height: Math.min(48, s * theme.spacing.unit) }} title={`${s}`} />)}
          </div>
          {(["sm", "md", "lg", "xl"] as const).map((k) => <TokenText key={k} path={["radius", k]} label={`Radius ${k.toUpperCase()}`} />)}
        </Section>
        <Section title="Shadows" defaultOpen={false}>
          {(["sm", "md", "lg"] as const).map((k) => <TokenText key={k} path={["shadows", k]} label={`Shadow ${k.toUpperCase()}`} />)}
        </Section>
        <Section title="Motion" defaultOpen={false}>
          {(["fast", "base", "slow"] as const).map((k) => <TokenText key={k} path={["motion", "durations", k]} label={`Duration ${k} (ms)`} type="number" />)}
          {(["standard", "out", "in-out"] as const).map((k) => <TokenText key={k} path={["motion", "easings", k]} label={`Ease ${k}`} />)}
        </Section>
        <Section title="Layout" defaultOpen={false}>
          {(["sm", "md", "lg"] as const).map((k) => <TokenText key={k} path={["breakpoints", k]} label={`Breakpoint ${k.toUpperCase()}`} type="number" />)}
          {(["sm", "md", "lg", "xl"] as const).map((k) => <TokenText key={k} path={["containers", k]} label={`Container ${k.toUpperCase()}`} />)}
        </Section>
      </div>
    </div>
  );
}

