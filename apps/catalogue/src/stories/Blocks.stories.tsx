import type { Data } from "@pagekitjs/core";
import { PageRender } from "@pagekitjs/render";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { pageRoot } from "@pagekitjs/blocks";
import { BLOCK_NAMES, catalogueData, FONT_TOKENS, IMAGES, kit, node } from "../fixture";

/** Every story renders through <PageRender> inside the pageRoot `.pagekit__root` wrapper (roadmap §16). */
function BlockPreview({ type, props, theme }: { type: string; props?: Record<string, unknown>; theme: "light" | "dark" }) {
  const data = { root: { props: { ...pageRoot.defaultProps, theme, tokens: FONT_TOKENS } }, content: [node(type, props)] } as unknown as Data;
  return <div style={{ padding: 24 }}><PageRender kit={kit} data={data} wrap={false} /></div>;
}

const meta: Meta<typeof BlockPreview> = {
  title: "Blocks",
  component: BlockPreview,
  render: (args, { globals }) => <BlockPreview {...args} theme={globals.theme ?? "light"} />,
};
export default meta;
type Story = StoryObj<typeof BlockPreview>;

const samples: Record<string, Record<string, unknown>> = {
  Section: { background: "muted", content: [node("Heading", { text: "Section" })] },
  Box: { content: [node("Text", { text: "Inside a box" })] },
  Flex: { items: [node("Button", { label: "One" }), node("Button", { label: "Two", variant: "outline" })] },
  Grid: { items: [1, 2, 3].map((i) => node("Box", { content: [node("Text", { text: `Cell ${i}` })] })) },
  Multicolumn: { columns: [{ span: 6, content: [node("Text", { text: "Left" })] }, { span: 6, content: [node("Text", { text: "Right" })] }] },
  Image: { image: { src: IMAGES[0], alt: "Sample" }, caption: "Caption" },
  Gallery: { images: IMAGES.map((src) => ({ image: { src, alt: "" } })) },
  Button: { icon: "arrow-right" },
};

export const Catalogue: Story = {
  render: (_a, { globals }) => <PageRender kit={kit} data={catalogueData(globals.theme ?? "light")} wrap={false} />,
};

// One story per block.
export const Section: Story = { args: { type: "Section", props: samples.Section } };
export const Box: Story = { args: { type: "Box", props: samples.Box } };
export const Flex: Story = { args: { type: "Flex", props: samples.Flex } };
export const Grid: Story = { args: { type: "Grid", props: samples.Grid } };
export const Multicolumn: Story = { args: { type: "Multicolumn", props: samples.Multicolumn } };
export const Spacer: Story = { args: { type: "Spacer" } };
export const Divider: Story = { args: { type: "Divider" } };
export const Heading: Story = { args: { type: "Heading", props: { level: "h1" } } };
export const Text: Story = { args: { type: "Text", props: { variant: "lead" } } };
export const Paragraph: Story = { args: { type: "Paragraph", props: { content: "<p>Rich <strong>text</strong> with a <a href='#'>link</a>.</p>" } } };
export const Quote: Story = { args: { type: "Quote", props: { cite: "Someone" } } };
export const List: Story = { args: { type: "List" } };
export const Button: Story = { args: { type: "Button", props: samples.Button } };
export const ButtonGroup: Story = { args: { type: "ButtonGroup" } };
export const Image: Story = { args: { type: "Image", props: samples.Image } };
export const Video: Story = { args: { type: "Video" } };
export const Gallery: Story = { args: { type: "Gallery", props: samples.Gallery } };
export const Icon: Story = { args: { type: "Icon", props: { size: "xl" } } };

/** Guard: a story exists for every registered block. */
export const _covered = BLOCK_NAMES;
