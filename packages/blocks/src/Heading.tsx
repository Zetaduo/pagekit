import { defineComponent } from "@pagekit/core";

export interface HeadingProps {
  text: string;
  level: "h1" | "h2" | "h3";
}

export const Heading = defineComponent<HeadingProps>({
  name: "Heading",
  label: "Heading",
  category: "typography",
  icon: "heading",
  fields: {
    text: { type: "text", contentEditable: true },
    level: { type: "select", options: [{ label: "H1", value: "h1" }, { label: "H2", value: "h2" }, { label: "H3", value: "h3" }] },
  },
  defaultProps: { text: "Heading", level: "h2" },
  render: ({ text, level }) => {
    const Tag = level;
    return <Tag className="font-pk-sans text-3xl font-semibold text-pk-fg">{text}</Tag>;
  },
});
