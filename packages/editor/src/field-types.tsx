"use client";
import { AutoField, type Plugin } from "@puckeditor/core";
import type { FieldRegistry } from "@pagekit/core";
import { builtinFields, FieldNameProvider, FieldPortalProvider, FieldShell, fieldRules, humanize, SubFieldProvider, useFieldName, type SubFieldRenderer } from "@pagekit/fields";
import type { FunctionComponent, ReactNode } from "react";
import { useFieldTransport } from "./context";
import { usePortalContainer } from "./portal";

type FieldTypeProps = {
  field: { type: string; label?: string } & Record<string, unknown>;
  name?: string;
  id?: string;
  value: unknown;
  onChange: (value: unknown) => void;
  readOnly?: boolean;
  children: ReactNode;
};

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
}

/**
 * One plugin supplying `overrides.fieldTypes` (roadmap §8.1, Phase 3b):
 * - every registered pagekit field type (native mode), framed by `FieldShell` (humanised label, description, error);
 * - every Puck built-in type, re-implemented by `@pagekit/fields` (Puck's default UI, passed as `children`, is not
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
            <Builtin {...p} name={p.name ?? ctxName ?? p.id ?? type} id={p.id} readOnly={p.readOnly}>{type === "richtext" ? children : null}</Builtin>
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
          <FieldShell label={p.field.label} name={name} description={rules.description} readOnly={p.readOnly}>
            {render ? render({ ...p, name }) : null}
          </FieldShell>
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
        const ctxName = useFieldName();
        const name = p.name ?? ctxName ?? p.id ?? type;
        const rules = fieldRules(p.field);
        // overrides.fieldTypes replaces the WHOLE field (label included) for user types: FieldShell re-adds it.
        return (
          <Providers>
            <FieldShell label={p.field.label ?? humanize(name)} name={name} description={rules.description} required={rules.required} readOnly={p.readOnly}>
              <Render {...p} name={name} ctx={transport ? { portalContainer, transport } : { portalContainer }} />
            </FieldShell>
          </Providers>
        );
      };
      FieldType.displayName = `PagekitField(${type})`;
      fieldTypes[type] = FieldType;
    }
  }
  return { name: "pagekit-field-types", overrides: { fieldTypes } as Plugin["overrides"] };
}
