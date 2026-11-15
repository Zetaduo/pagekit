/**
 * `@pagekitjs/fields` public API.
 * @packageDocumentation
 * @module @pagekitjs/fields
 */
import { fieldSchema, type FieldSchema, type PagekitRegistry } from "@pagekitjs/core";
import { colorField } from "./color";
import { iconField } from "./icon";
import { imageField } from "./image";
import { linkField } from "./link";
import { spacingField } from "./spacing";
import { typographyField } from "./typography";
import { responsiveField } from "./responsive";
import { codeField } from "./code";
import { dateField } from "./date";
import { gradientField } from "./gradient";
import { shadowField } from "./shadow";
import { animationField } from "./animation";
import { richTextField } from "./rich-text";
import { actionField } from "./action";

export { colorField, ColorInput, normalizeHex, colorValue, type ColorOptions } from "./color";
export { typographyField, TypographyInput, typographyValue, typographyStyle, TYPE_PRESETS, type TypographyOptions, type TypographyValue } from "./typography";
export { BreakpointsProvider, responsiveField, ResponsiveInput, type ResponsiveOptions } from "./responsive";
export { codeField, CodeInput, CODE_LANGUAGES, type CodeOptions } from "./code";
export { dateField, DateInput, formatDate, localToIso, type DateOptions } from "./date";
export { gradientField, GradientInput, gradientValue, gradientCss, type GradientOptions, type GradientValue } from "./gradient";
export { animationField, AnimationInput, animationValue, MOTION_REPLAY_EVENT, type AnimationOptions, type AnimationValue } from "./animation";
export { shadowField, ShadowInput, shadowValue, shadowCss, type ShadowOptions, type ShadowValue } from "./shadow";
export { imageField, ImageInput, imageValue, type ImageValue, type ImageOptions } from "./image";
export { useMediaPicker, MediaSourcesProvider, mediaMimeAccept, type MediaPickOptions, type MediaSource, type MediaFieldAccept } from "./media";
export { linkField, LinkInput, linkValue, isSafeHref, linkProps, pagePath, type LinkValue, type LinkOptions } from "./link";
export { richTextField, RichTextInput, richTextValue, type RichTextOptions, type RichTextValue } from "./rich-text";
export { iconField, IconInput, type IconOptions } from "./icon";
export { spacingField, SpacingInput, spacingStyle, spacingValue, SPACE_KEYS, type SpaceKey, type SpaceSide, type SpacingValue, type SpacingSides, type SpacingOptions } from "./spacing";
export { actionField, ActionInput } from "./action";
export { Popover, type VirtualAnchor, PillToggle, Segmented, MiniSelect, SubRow } from "./ui";

/** Default field preset for `createPagekit({ presets: [defaultFields, basicBlocks] })`. */
export const defaultFields: PagekitRegistry = {
  fields: [colorField, imageField, linkField, iconField, spacingField, typographyField, responsiveField, codeField, dateField, gradientField, shadowField, animationField, richTextField, actionField],
};

/** Value schemas for `defaultFields`, without the editor inputs. See `@pagekitjs/fields/schema`. */
export const defaultFieldSchemas: readonly FieldSchema[] = (defaultFields.fields ?? []).map((f) => fieldSchema(f));
export { Modal, cx, helperClass, inputClass, monoInputClass } from "./ui";
export { FieldShell, rowLayout, FieldResetProvider, useFieldReset, type FieldReset, humanize, validate, fieldRules, SubFieldProvider, useSubField, FieldPortalProvider, useFieldPortal, FieldErrorsProvider, useFieldErrors, FieldNameProvider, useFieldName, type FieldShellProps, type FieldRules, type SubFieldRenderer } from "./shell";
export * from "./builtin";
