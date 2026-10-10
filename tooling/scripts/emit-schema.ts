// Emits packages/core/schema/component.schema.json from the built Zod schema.
// Run from packages/core after tsdown (see its build script).
import { mkdirSync } from "node:fs";
import { componentJsonSchema } from "../../packages/core/dist/manifest.js";

mkdirSync("schema", { recursive: true });
await Bun.write("schema/component.schema.json", JSON.stringify(componentJsonSchema, null, 2) + "\n");
console.log("emit-schema: wrote schema/component.schema.json");
const { themeJsonSchema } = await import("../../packages/core/dist/index.js");
await Bun.write("schema/theme.schema.json", JSON.stringify(themeJsonSchema, null, 2) + "\n");
console.log("emit-schema: wrote schema/theme.schema.json");
