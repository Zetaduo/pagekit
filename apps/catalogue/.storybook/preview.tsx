import "@fontsource/inter/400.css";
import "@fontsource/inter/600.css";
import "@puckeditor/core/puck.css";
import "@pagekitjs/blocks/styles.css";
import "@pagekitjs/fields/styles.css";
import type { Preview } from "@storybook/react-vite";

const preview: Preview = {
  globalTypes: {
    theme: { description: "pagekit theme", toolbar: { title: "Theme", items: ["light", "dark"], dynamicTitle: true } },
  },
  initialGlobals: { theme: "light" },
  parameters: { layout: "fullscreen" },
};
export default preview;
