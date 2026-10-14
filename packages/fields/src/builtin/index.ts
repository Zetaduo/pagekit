import type { ComponentType } from "react";
import { ExternalField } from "./external";
import { ArrayField, ObjectField } from "./group";
import { NumberField } from "./number";
import { RadioField, SelectField } from "./choice";
import { RichtextField } from "./richtext";
import { TextareaField, TextField } from "./text";
import type { BuiltinFieldProps } from "./common";

export { TextField, TextareaField, controlClass } from "./text";
export { NumberField, Slider, useScrub } from "./number";
export { SelectField, RadioField } from "./choice";
export { ArrayField, ObjectField } from "./group";
export { ExternalField } from "./external";
export { RichtextField } from "./richtext";
export { useFieldState, controlId, type BuiltinFieldProps, type AnyField } from "./common";

/** Every Puck built-in field type, re-implemented with the pagekit UI (`custom` and `slot` have no sidebar UI). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const builtinFields: Record<"text" | "textarea" | "number" | "select" | "radio" | "array" | "object" | "external" | "richtext", ComponentType<BuiltinFieldProps<any, any> & { children?: React.ReactNode }>> = {
  text: TextField,
  textarea: TextareaField,
  number: NumberField,
  select: SelectField,
  radio: RadioField,
  array: ArrayField,
  object: ObjectField,
  external: ExternalField,
  richtext: RichtextField,
};
export const BUILTIN_FIELD_TYPES = Object.keys(builtinFields) as Array<keyof typeof builtinFields>;

import { createElement } from "react";
import type { SubFieldRenderer } from "../shell";
/** Sub-field renderer without Puck (galleries, tests, non-Puck forms): dispatches straight to the built-ins. */
export const directSubField: SubFieldRenderer = ({ field, name, id, value, onChange, readOnly }) => {
  const C = builtinFields[field.type as keyof typeof builtinFields];
  return C ? createElement(C, { field, name, id, value, onChange, readOnly }) : null;
};
