import type { ComponentConfig, Data, DefaultComponentProps, Fields, Plugin, PuckComponent } from "@puckeditor/core";

export type PropsMigration = (props: Record<string, unknown>) => Record<string, unknown>;

/**
 * Declarative block data fetch. `resolvePage` calls `DataAdapter.load` and writes the result onto `into`
 * (default `"data"`) before the component's own `resolveData`, if it has one.
 */
export interface ComponentDataBinding {
  /** Stable id passed to `DataAdapter.load` as `key`. */
  key: string;
  /** Prop names copied into the load request's `args`. */
  args?: readonly string[];
  /** Prop the loaded value is written to. Default `"data"`. */
  into?: string;
}

/** pagekit metadata carried alongside a Puck ComponentConfig. */
export interface PagekitMeta {
  name: string;
  category?: string;
  icon?: string;
  keywords?: string[];
  description?: string;
  /** Component data version (prop migrations run up to this). Defaults to 1. */
  version?: number;
  /** `{ [toVersion]: (props) => props }` */
  migrations?: Record<number, PropsMigration>;
  /** Optional `DataAdapter` binding. Shared with the schema; the host adapter performs the fetch. */
  data?: ComponentDataBinding;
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

/** Code-first component definition: a Puck ComponentConfig plus pagekit metadata (roadmap §5.2). */
export function defineComponent<P extends DefaultComponentProps>(def: PagekitComponent<P>): PagekitComponent<P> {
  return def;
}

export function definePlugin(def: Plugin): Plugin {
  return def;
}

export type { Data };
export type { Slot, SlotComponent } from "@puckeditor/core";
