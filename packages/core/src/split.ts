/**
 * Schema vs implementation (issue #70). The shared part of a block (fields, defaults, version, migrations)
 * is usable without a React render. Each host registers its own render per component type.
 */
import type { ComponentType } from "react";
import type { DefaultComponentProps } from "@puckeditor/core";
import type { ComponentDataBinding, PagekitComponent, PropsMigration } from "./define";

/**
 * Shared block contract. No React render, no host router. Pass renders separately:
 * `createPagekit({ schema: { components }, components: { Hero: MyHero } })`.
 */
export interface ComponentSchema<P extends DefaultComponentProps = DefaultComponentProps> {
  name: string;
  label?: string;
  fields?: PagekitComponent<P>["fields"];
  defaultProps?: Partial<P>;
  category?: string;
  icon?: string;
  keywords?: string[];
  description?: string;
  version?: number;
  migrations?: Record<number, PropsMigration>;
  /** Declarative `DataAdapter` binding. See {@link ComponentDataBinding}. */
  data?: ComponentDataBinding;
  inline?: boolean;
  permissions?: PagekitComponent<P>["permissions"];
  /** Puck AI hints. Kept on the schema so a split does not drop them. */
  ai?: unknown;
}

/**
 * Identity helper for a render-free block contract.
 * The argument is not checked against Puck's built-in field union (custom types such as `image` and `link`
 * are normal here). `P` is only the return type, for callers that want a props hint.
 */
export function defineComponentSchema<P extends DefaultComponentProps = DefaultComponentProps>(
  schema: { name: string } & Record<string, unknown>,
): ComponentSchema<P> {
  if (!schema.name) throw new Error("pagekit: component schema without a name");
  return schema as unknown as ComponentSchema<P>;
}

const SCHEMA_KEYS = ["name", "label", "fields", "defaultProps", "category", "icon", "keywords", "description", "version", "migrations", "data", "inline", "permissions", "ai"] as const;

/** Shared part of a full component. `render` and resolve hooks stay with the implementation. */
export function componentSchema<P extends DefaultComponentProps>(component: PagekitComponent<P> | ComponentSchema<P>): ComponentSchema<P> {
  const src = component as unknown as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of SCHEMA_KEYS) if (src[k] !== undefined) out[k] = src[k];
  if (typeof out.name !== "string" || !out.name) throw new Error("pagekit: component schema without a name");
  return out as unknown as ComponentSchema<P>;
}

/** A React render, or a render plus the hooks that close over host code. */
export type ComponentImplementation<P extends DefaultComponentProps = DefaultComponentProps> =
  | ComponentType<P>
  | {
      render: ComponentType<P>;
      resolveData?: PagekitComponent<P>["resolveData"];
      resolveFields?: PagekitComponent<P>["resolveFields"];
      resolvePermissions?: PagekitComponent<P>["resolvePermissions"];
      inline?: boolean;
    };

/** Thrown when a component schema has no render. `missing` is the component names. */
export class PagekitMissingImplementationError extends Error {
  readonly missing: readonly string[];
  constructor(missing: readonly string[]) {
    const list = missing.map((n) => `"${n}"`).join(", ");
    const hint = missing.map((n) => `${n}: Your${n}`).join(", ");
    super(`pagekit: missing implementation for component ${list}. Pass components: { ${hint} } or a defineComponent() that includes render.`);
    this.name = "PagekitMissingImplementationError";
    this.missing = missing;
  }
}

export function warnNoSchema(kind: "component" | "field", names: readonly string[]): void {
  if (!names.length) return;
  const quoted = names.map((n) => `"${n}"`).join(", ");
  console.warn(`pagekit: no schema for ${kind} ${quoted}; ${names.length === 1 ? "it was" : "they were"} not registered.`);
}

export function warnNoFieldRender(names: readonly string[]): void {
  if (!names.length) return;
  const quoted = names.map((n) => `"${n}"`).join(", ");
  console.warn(
    `pagekit: no editor implementation for field ${quoted}. Pass fields: { ${names[0]}: YourInput } or set unknownFieldTypes: "ignore" on a render-only kit.`,
  );
}

/** A `defineComponent()` result (schema and render together), as opposed to a bare render function. */
export function isFullComponent(v: unknown): v is PagekitComponent {
  return !!v && typeof v === "object" && typeof (v as PagekitComponent).name === "string" && typeof (v as PagekitComponent).render === "function";
}
