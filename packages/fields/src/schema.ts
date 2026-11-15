/**
 * Schema entry. Importing this still evaluates the field input modules (zod schemas live beside the inputs).
 * A render host that must not load field UIs should pass its own `defineFieldSchema()` values, or read
 * `value` JSON Schema from `GET /schema`.
 */
export { defaultFieldSchemas } from "./index";
