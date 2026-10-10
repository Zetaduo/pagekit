import "./styles.css";

import type { PagekitRegistry } from "@pagekit/core";
import { colorField } from "./color";

export { colorField, ColorInput, type ColorOptions } from "./color";
/** Default field preset for `createPagekit({ presets: [defaultFields] })`. */
export const defaultFields: PagekitRegistry = { fields: [colorField] };
