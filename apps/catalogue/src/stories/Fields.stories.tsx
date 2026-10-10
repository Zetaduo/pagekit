import type { FieldRenderProps } from "@pagekitjs/core";
import { PagekitPortalProvider, usePortalContainer } from "@pagekitjs/editor";
import { ColorInput, IconInput, ImageInput, LinkInput, SpacingInput } from "@pagekitjs/fields";
import { PAGEKIT_SCOPE_CLASS } from "@pagekitjs/core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState, type ComponentType } from "react";
import { IMAGES } from "../fixture";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function Harness({ Input, type, initial, theme }: { Input: ComponentType<FieldRenderProps<any, any>>; type: string; initial: unknown; theme: "light" | "dark" }) {
  return (
    <PagekitPortalProvider theme={theme}>
      <Inner Input={Input} type={type} initial={initial} theme={theme} />
    </PagekitPortalProvider>
  );
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function Inner({ Input, type, initial, theme }: { Input: ComponentType<FieldRenderProps<any, any>>; type: string; initial: unknown; theme: "light" | "dark" }) {
  const [value, setValue] = useState(initial);
  const portalContainer = usePortalContainer();
  return (
    <div className={PAGEKIT_SCOPE_CLASS} data-theme={theme} style={{ padding: 24 }}>
      <div className="bg-ui-panel font-ui-sans text-ui-body text-ui-text" style={{ width: 296, padding: 16 }}>
        <Input field={{ type, label: type }} name={type} value={value} onChange={setValue} ctx={{ portalContainer }} />
        <pre className="mt-4 font-ui-mono text-ui-helper text-ui-tertiary">{JSON.stringify(value, null, 2)}</pre>
      </div>
    </div>
  );
}

const meta: Meta<typeof Harness> = {
  title: "Fields",
  component: Harness,
  render: (args, { globals }) => <Harness {...args} theme={globals.theme ?? "light"} />,
};
export default meta;
type Story = StoryObj<typeof Harness>;

export const Color: Story = { args: { Input: ColorInput, type: "color", initial: "#6366f1" } };
export const Image: Story = { args: { Input: ImageInput, type: "image", initial: { src: IMAGES[1], alt: "Two", width: 800, height: 450 } } };
export const Link: Story = { args: { Input: LinkInput, type: "link", initial: { href: "/about" } } };
export const Icon: Story = { args: { Input: IconInput, type: "icon", initial: "star" } };
export const Spacing: Story = { args: { Input: SpacingInput, type: "spacing", initial: { padding: { top: "4", right: "4", bottom: "4", left: "4" } } } };
