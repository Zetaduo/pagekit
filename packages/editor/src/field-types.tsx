"use client";
import { FieldLabel, type Plugin } from "@puckeditor/core";
import type { FieldRegistry } from "@pagekit/core";
import type { FunctionComponent, ReactNode } from "react";
import { useFieldTransport } from "./context";
import { usePortalContainer } from "./portal";

type FieldTypeProps = {
  field: { type: string; label?: string } & Record<string, unknown>;
  name: string;
  id?: string;
  value: unknown;
  onChange: (value: unknown) => void;
  readOnly?: boolean;
  children: ReactNode;
};

/**
 * Puck-native custom field types: one plugin supplying `overrides.fieldTypes[type]` for every
 * registered pagekit field (roadmap §8.1). Works at top level and nested inside array/object fields
 * (verified in Phase 0). In `fallback` mode the registry compiles fields to `type: "custom"` instead,
 * and this plugin contributes nothing.
 */
export function createFieldTypesPlugin(registry: FieldRegistry): Plugin {
  const fieldTypes: Record<string, FunctionComponent<FieldTypeProps>> = {};
  if (registry.mode === "native") {
    for (const type of registry.types()) {
      const def = registry.get(type)!;
      const Render = def.render;
      const FieldType: FunctionComponent<FieldTypeProps> = ({ children: _c, ...p }) => {
        const portalContainer = usePortalContainer();
        const transport = useFieldTransport();
        // overrides.fieldTypes replaces the WHOLE field (label included) for user types, so we
        // re-add Puck's own label to match built-in fields.
        return (
          <FieldLabel label={p.field.label ?? p.name} el="div" {...(p.readOnly !== undefined ? { readOnly: p.readOnly } : {})}>
            <Render {...p} ctx={transport ? { portalContainer, transport } : { portalContainer }} />
          </FieldLabel>
        );
      };
      FieldType.displayName = `PagekitField(${type})`;
      fieldTypes[type] = FieldType;
    }
  }
  return { name: "pagekit-field-types", overrides: { fieldTypes } as Plugin["overrides"] };
}
