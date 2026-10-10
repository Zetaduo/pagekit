import type { ComponentConfig, Config, Data, DefaultComponentProps, Fields, Plugin, PuckComponent } from "@puckeditor/core";

/** pagekit metadata carried alongside a Puck ComponentConfig. */
export interface PagekitMeta {
  name: string;
  category?: string;
  icon?: string;
  keywords?: string[];
  description?: string;
  version?: number;
  migrations?: Record<number, (props: Record<string, unknown>) => Record<string, unknown>>;
}

/**
 * Puck's ComponentConfig<P> constraint (LeftOrExactRight) can't be proven for an open generic,
 * so we re-type the prop-dependent keys and keep the rest of Puck's shape.
 */
type PuckComponentConfig<P extends DefaultComponentProps> = Omit<ComponentConfig, "render" | "defaultProps" | "fields"> & {
  render: PuckComponent<P>;
  defaultProps?: Partial<P>;
  fields?: Fields<P>;
};

export type PagekitComponent<P extends DefaultComponentProps = DefaultComponentProps> = PuckComponentConfig<P> & PagekitMeta;

export function defineComponent<P extends DefaultComponentProps>(def: PagekitComponent<P>): PagekitComponent<P> {
  return def;
}

export interface PagekitField<V = unknown, O = Record<string, unknown>> {
  type: string;
  label?: string;
  options?: O;
  defaultValue?: V;
}
export function defineField<V, O>(def: PagekitField<V, O>): PagekitField<V, O> {
  return def;
}

export function definePlugin(def: Plugin): Plugin {
  return def;
}

export interface CreatePagekitOptions {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- render props are contravariant
  components: PagekitComponent<any>[];
  categories?: Config["categories"];
  root?: Config["root"];
  plugins?: Plugin[];
}

export interface Pagekit {
  editorConfig: Config;
  renderConfig: Config;
  plugins: Plugin[];
  versions: Record<string, number>;
}

/** Placeholder kit factory: builds a Puck Config from an explicit registry (Option A). */
export function createPagekit(options: CreatePagekitOptions): Pagekit {
  const components: Record<string, ComponentConfig> = {};
  const versions: Record<string, number> = {};
  for (const c of options.components) {
    if (components[c.name]) throw new Error(`pagekit: duplicate component name "${c.name}"`);
    const { name, category, icon, keywords, description, version, migrations: _m, ...puck } = c;
    components[name] = {
      ...puck,
      metadata: { ...puck.metadata, pagekit: { icon, category, keywords, description, version: version ?? 1 } },
    };
    versions[name] = version ?? 1;
  }
  const config: Config = {
    components,
    ...(options.root ? { root: options.root } : {}),
    ...(options.categories ? { categories: options.categories } : {}),
  };
  // TODO(phase 1): strip editor-only code (resolveFields etc.) from renderConfig.
  return { editorConfig: config, renderConfig: config, plugins: options.plugins ?? [], versions };
}

export type { Data };
