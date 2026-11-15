"use client";
import { AutoField, createUsePuck, type Config, type Plugin } from "@puckeditor/core";
import type { FieldRegistry } from "@pagekitjs/core";
import { builtinFields, FieldResetProvider, rowLayout, type FieldReset, FieldNameProvider, FieldPortalProvider, FieldShell, fieldRules, humanize, SubFieldProvider, useFieldName, type SubFieldRenderer } from "@pagekitjs/fields";
import { createContext, useContext, type FunctionComponent, type ReactNode } from "react";
import { useFieldTransport, usePagekitAdapters, usePlaceholderImage } from "./context";
import { usePortalContainer } from "./portal";
import { SectionScope } from "./sections";

type FieldTypeProps = {
  field: { type: string; label?: string } & Record<string, unknown>;
  name?: string;
  id?: string;
  value: unknown;
  onChange: (value: unknown) => void;
  readOnly?: boolean;
  children: ReactNode;
};

const usePuck = createUsePuck();

/** Default-value lookup for reset-to-default. PageSettings supplies the page meta defaults; otherwise the selected block's. */
type DefaultsLookup = (name: string) => { has: boolean; value?: unknown };
const DefaultsContext = createContext<DefaultsLookup | null>(null);
export const FieldDefaultsProvider = DefaultsContext.Provider;

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * Reset state for a top-level prop: the default comes from the selected component's `defaultProps` (Puck doesn't
 * pass it to field overrides). Nested paths (`items[0].title`) have no per-field default and get none.
 */
function useReset(config: Config | undefined, name: string, value: unknown, onChange: (v: unknown) => void, readOnly?: boolean): FieldReset | null {
  const lookup = useContext(DefaultsContext);
  const type = usePuck((s) => s.selectedItem?.type);
  if (readOnly || /[.[]/.test(name)) return null;
  let def: { has: boolean; value?: unknown };
  if (lookup) def = lookup(name);
  else {
    const comp = type ? (config?.components as Record<string, { defaultProps?: Record<string, unknown> }> | undefined)?.[type] : undefined;
    def = comp?.defaultProps && name in comp.defaultProps ? { has: true, value: comp.defaultProps[name] } : { has: false };
  }
  if (!def.has) return null;
  return { dirty: !same(value, def.value), reset: () => onChange(structuredClone(def.value)) };
}

/** Wraps a field override: provides its reset (or explicitly none, so nested shells don't inherit the parent's). */
function ResetScope({ config, name, value, onChange, readOnly, children }: { config: Config | undefined; name: string; value: unknown; onChange: (v: unknown) => void; readOnly?: boolean | undefined; children: ReactNode }) {
  const r = useReset(config, name, value, onChange, readOnly);
  return <FieldResetProvider value={r}>{children}</FieldResetProvider>;
}

/** Nested fields (array items, object members) render through Puck's AutoField, so they hit these overrides too. */
const autoFieldRenderer: SubFieldRenderer = ({ field, name, id, value, onChange, readOnly }) => (
  <FieldNameProvider value={name}>
    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
    <AutoField field={field as any} id={id} value={value} onChange={onChange} {...(readOnly !== undefined ? { readOnly } : {})} />
  </FieldNameProvider>
);

function Providers({ children }: { children: ReactNode }) {
  const portal = usePortalContainer();
  return (
    <FieldPortalProvider value={portal}>
      <SubFieldProvider value={autoFieldRenderer}>{children}</SubFieldProvider>
    </FieldPortalProvider>
  );
}

export interface FieldTypesPluginOptions {
  /** Replace Puck's built-in field UIs (text, textarea, number, select, radio, array, object, external, richtext, custom frame) with pagekit's. Default true. */
  builtins?: boolean;
  /** Editor config, for reset-to-default (component `defaultProps`). Omit to disable resets. */
  config?: Config;
}

/**
 * One plugin supplying `overrides.fieldTypes` (roadmap §8.1, Phase 3b):
 * - every registered pagekit field type (native mode), framed by `FieldShell` (humanised label, description, error);
 * - every Puck built-in type, re-implemented by `@pagekitjs/fields` (Puck's default UI, passed as `children`, is not
 *   rendered, except richtext whose TipTap editor we keep inside our frame);
 * - `custom`: our frame around the user's `render`.
 */
export function createFieldTypesPlugin(registry: FieldRegistry, opts: FieldTypesPluginOptions = {}): Plugin {
  const fieldTypes: Record<string, FunctionComponent<FieldTypeProps>> = {};
  if (opts.builtins !== false) {
    for (const [type, Builtin] of Object.entries(builtinFields)) {
      const C: FunctionComponent<FieldTypeProps> = ({ children, ...p }) => {
        const ctxName = useFieldName();
        return (
          <Providers>
            <SectionScope field={p.field}>
              <ResetScope config={opts.config} name={p.name ?? ctxName ?? ""} value={p.value} onChange={p.onChange} readOnly={p.readOnly}>
                <Builtin {...p} name={p.name ?? ctxName ?? p.id ?? type} id={p.id} readOnly={p.readOnly}>{type === "richtext" ? children : null}</Builtin>
              </ResetScope>
            </SectionScope>
          </Providers>
        );
      };
      C.displayName = `PagekitBuiltinField(${type})`;
      fieldTypes[type] = C;
    }
    const Custom: FunctionComponent<FieldTypeProps> = ({ children: _c, ...p }) => {
      const render = (p.field as { render?: (props: unknown) => ReactNode }).render;
      const ctxName = useFieldName();
      const name = p.name ?? ctxName ?? p.id ?? "field";
      const rules = fieldRules(p.field);
      return (
        <Providers>
          <SectionScope field={p.field}>
            <ResetScope config={opts.config} name={name} value={p.value} onChange={p.onChange} readOnly={p.readOnly}>
              <FieldShell label={p.field.label} name={name} description={rules.description} readOnly={p.readOnly} layout={rowLayout(rules, "stacked")} width={rules.width}>
                {render ? render({ ...p, name }) : null}
              </FieldShell>
            </ResetScope>
          </SectionScope>
        </Providers>
      );
    };
    Custom.displayName = "PagekitCustomField";
    fieldTypes.custom = Custom;
  }
  if (registry.mode === "native") {
    for (const type of registry.types()) {
      const def = registry.get(type)!;
      const Render = def.render;
      const FieldType: FunctionComponent<FieldTypeProps> = ({ children: _c, ...p }) => {
        const portalContainer = usePortalContainer();
        const transport = useFieldTransport();
        const adapters = usePagekitAdapters();
        const placeholderImage = usePlaceholderImage();
        const ctxName = useFieldName();
        const name = p.name ?? ctxName ?? p.id ?? type;
        const rules = fieldRules(p.field);
        // overrides.fieldTypes replaces the WHOLE field (label included) for user types: FieldShell re-adds it.
        return (
          <Providers>
            <SectionScope field={p.field}>
            <ResetScope config={opts.config} name={name} value={p.value} onChange={p.onChange} readOnly={p.readOnly}>
              <FieldShell label={p.field.label ?? humanize(name)} name={name} description={rules.description} required={rules.required} readOnly={p.readOnly} layout={rowLayout(rules, def.layout ?? "stacked")} width={rules.width}>
                {/* The control's own nested shells (e.g. gradient stop colour) must not show this field's reset. */}
                <FieldResetProvider value={null}>
                  {Render ? (
                    <Render {...p} name={name} ctx={{ portalContainer, ...(transport ? { transport } : {}), ...(adapters ? { adapters } : {}), ...(placeholderImage !== undefined ? { placeholderImage } : {}) }} />
                  ) : (
                    <span className="text-ui-helper text-ui-tertiary">No editor UI for {type}.</span>
                  )}
                </FieldResetProvider>
              </FieldShell>
            </ResetScope>
            </SectionScope>
          </Providers>
        );
      };
      FieldType.displayName = `PagekitField(${type})`;
      fieldTypes[type] = FieldType;
    }
  }
  return { name: "pagekit-field-types", overrides: { fieldTypes } as Plugin["overrides"] };
}
