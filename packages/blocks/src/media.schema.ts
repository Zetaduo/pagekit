import { defineComponentSchema } from "@pagekitjs/core/schema";
import { motionField, opts, toggle } from "./schema-options";

const aspectOptions = opts(["auto", "Original"], ["1/1", "1:1"], ["4/3", "4:3"], ["3/2", "3:2"], ["16/9", "16:9"], ["3/4", "3:4"], ["21/9", "21:9"]);

export const imageSchema = defineComponentSchema({
  name: "Image",
  category: "media",
  icon: "image",
  keywords: ["picture", "photo"],
  fields: {
    image: { type: "image" },
    aspect: { type: "select", options: aspectOptions },
    fit: { type: "radio", options: opts(["cover", "Cover"], ["contain", "Contain"]) },
    radius: { type: "select", options: opts(["none", "None"], ["md", "M"], ["lg", "L"], ["xl", "XL"]) },
    caption: { type: "text" },
  },
  defaultProps: { image: null, aspect: "16/9", fit: "cover", radius: "lg", caption: "" },
});

export const videoSchema = defineComponentSchema({
  name: "Video",
  category: "media",
  icon: "video",
  keywords: ["youtube", "vimeo", "mp4"],
  fields: {
    url: { type: "text", label: "URL (YouTube, Vimeo, mp4)" },
    poster: { type: "text", label: "Poster image URL" },
    autoplay: toggle("Autoplay (muted)"),
    title: { type: "text", label: "Accessible title" },
  },
  defaultProps: { url: "", poster: "", autoplay: false, title: "Video" },
});

export const gallerySchema = defineComponentSchema({
  name: "Gallery",
  category: "media",
  icon: "images",
  fields: {
    images: {
      type: "array",
      arrayFields: { image: { type: "image" } },
      defaultItemProps: { image: null },
      getItemSummary: (it: { image?: { alt?: string } | null } | undefined, i?: number) => it?.image?.alt || `Image ${(i ?? 0) + 1}`,
    },
    layout: { type: "radio", label: "Columns", options: opts(["2", "2"], ["3", "3"], ["4", "4"]) },
    aspect: { type: "select", options: aspectOptions },
    animation: motionField({ stagger: true }),
  },
  defaultProps: { images: [{ image: null }, { image: null }, { image: null }], layout: "3", aspect: "1/1", animation: { preset: "fade-up", trigger: "in-view", stagger: 60 } },
});

export const iconSchema = defineComponentSchema({
  name: "Icon",
  category: "media",
  icon: "smile",
  fields: {
    icon: { type: "icon" },
    size: { type: "radio", options: opts(["sm", "S"], ["md", "M"], ["lg", "L"], ["xl", "XL"]) },
    color: { type: "select", options: opts(["fg", "Text"], ["muted", "Muted"], ["primary", "Primary"], ["accent", "Accent"]) },
    label: { type: "text", label: "Accessible label (blank = decorative)" },
  },
  defaultProps: { icon: "star", size: "md", color: "primary", label: "" },
});

/** Opt-in Embed block (not in `basicBlocks`). The host supplies a sanitizer on the render. */
export const embedSchema = defineComponentSchema({
  name: "Embed",
  category: "media",
  icon: "code",
  fields: { html: { type: "textarea", label: "HTML" }, aspect: { type: "select", options: aspectOptions } },
  defaultProps: { html: "", aspect: "auto" },
});

export const mediaSchemas = [imageSchema, videoSchema, gallerySchema, iconSchema];
