/**
 * Field schemas without editor inputs. This entry does not import React, Tiptap, or lucide.
 */
import { actionFieldSchema } from "./action.schema";
import { animationFieldSchema } from "./animation.schema";
import { codeFieldSchema } from "./code.schema";
import { colorFieldSchema } from "./color.schema";
import { dateFieldSchema } from "./date.schema";
import { gradientFieldSchema } from "./gradient.schema";
import { iconFieldSchema } from "./icon.schema";
import { imageFieldSchema } from "./image.schema";
import { linkFieldSchema } from "./link.schema";
import { responsiveFieldSchema } from "./responsive.schema";
import { richTextFieldSchema } from "./rich-text.schema";
import { shadowFieldSchema } from "./shadow.schema";
import { spacingFieldSchema } from "./spacing.schema";
import { typographyFieldSchema } from "./typography.schema";

export const defaultFieldSchemas = [
  colorFieldSchema,
  imageFieldSchema,
  linkFieldSchema,
  iconFieldSchema,
  spacingFieldSchema,
  typographyFieldSchema,
  responsiveFieldSchema,
  codeFieldSchema,
  dateFieldSchema,
  gradientFieldSchema,
  shadowFieldSchema,
  animationFieldSchema,
  richTextFieldSchema,
  actionFieldSchema,
];
