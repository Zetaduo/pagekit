"use client";
import type { ComponentConfig, Config, Data } from "@puckeditor/core";
import { findMissingComponents } from "@pagekitjs/core";
import type { ComponentType } from "react";

export interface MissingComponentProps {
  type: string;
  props: Record<string, unknown>;
}

/** Default editor placeholder for a block whose component no longer exists. Props are kept untouched. */
export function MissingComponent({ type, props }: MissingComponentProps) {
  const keys = Object.keys(props).filter((k) => k !== "id" && k !== "puck" && k !== "editMode");
  return (
    <div data-pk-missing={type} role="note"
      style={{ margin: 8, padding: "12px 16px", border: "1px dashed var(--pagekit-ui-danger, #c62828)", borderRadius: 6, font: "500 13px/18px var(--pagekit-ui-font-sans, system-ui)", color: "var(--pagekit-ui-text-secondary, #555)", background: "color-mix(in srgb, var(--pagekit-ui-danger, #c62828) 5%, transparent)" }}>
      Missing block <code style={{ fontFamily: "var(--pagekit-ui-font-mono, monospace)" }}>{type}</code>
      {keys.length ? <span> · {keys.length} prop{keys.length > 1 ? "s" : ""} kept</span> : null}
      <span style={{ display: "block", fontWeight: 400, fontSize: 12 }}>Not rendered on the live site. Delete it or restore the component.</span>
    </div>
  );
}

export const MISSING_CATEGORY = "_pagekitMissing";

/**
 * Add placeholder configs for component types used in `data` but absent from `config`, so Puck can show, select
 * and delete them instead of crashing; they are hidden from the insert list. Returns `config` itself if none.
 */
export function withMissingComponents(config: Config, data: Data, Placeholder: ComponentType<MissingComponentProps> = MissingComponent): Config {
  const missing = findMissingComponents(data, config.components);
  if (!missing.length) return config;
  const components: Record<string, ComponentConfig> = { ...config.components };
  for (const type of missing) {
    components[type] = {
      label: `Missing: ${type}`,
      fields: {},
      render: ({ puck: _p, editMode: _e, ...props }: Record<string, unknown>) => <Placeholder type={type} props={props} />,
      metadata: { pagekit: { missing: true } },
    } as unknown as ComponentConfig;
  }
  return { ...config, components, categories: { ...config.categories, [MISSING_CATEGORY]: { title: "Missing", components: missing, visible: false } } } as Config;
}
