/**
 * React-free schema helpers (`@pagekitjs/core/schema`).
 * Import this from block/field schema modules. The package root still re-exports the same names,
 * and that root also loads the editor compiler.
 */
export {
  componentSchema,
  defineComponentSchema,
  PagekitMissingImplementationError,
  type ComponentSchema,
} from "./split";
export type { ComponentDataBinding } from "./define";
export {
  defineFieldSchema,
  fieldSchema,
  type FieldImplementation,
  type FieldSchema,
} from "./field-schema";
export { ACTION_TYPES, actionFieldSchema, actionValueSchema, type ActionType, type ActionValue } from "./action-schema";
export { RENDERS_SCOPE } from "./scope";
