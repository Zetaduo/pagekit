import type { PagekitRegistry } from "@pagekit/core";
import { colorField } from "./color";
import { iconField } from "./icon";
import { imageField } from "./image";
import { linkField } from "./link";
import { spacingField } from "./spacing";

export { colorField, ColorInput, normalizeHex, type ColorOptions } from "./color";
export { imageField, ImageInput, imageValue, type ImageValue, type ImageOptions } from "./image";
export { linkField, LinkInput, linkValue, isSafeHref, pagePath, type LinkValue, type LinkOptions } from "./link";
export { iconField, IconInput, type IconOptions } from "./icon";
export { spacingField, SpacingInput, spacingStyle, SPACE_KEYS, type SpaceKey, type SpacingValue, type SpacingSides, type SpacingOptions } from "./spacing";
export { Popover, PillToggle } from "./ui";

/** Default field preset for `createPagekit({ presets: [defaultFields, basicBlocks] })`. */
export const defaultFields: PagekitRegistry = { fields: [colorField, imageField, linkField, iconField, spacingField] };
export { Modal, cx } from "./ui";
export { FieldShell, humanize, validate, fieldRules, SubFieldProvider, useSubField, FieldPortalProvider, useFieldPortal, FieldErrorsProvider, useFieldErrors, FieldNameProvider, useFieldName, type FieldShellProps, type FieldRules, type SubFieldRenderer } from "./shell";
export * from "./builtin";
