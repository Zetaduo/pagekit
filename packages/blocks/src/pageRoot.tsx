import { PAGEKIT_SCOPE_CLASS } from "@pagekit/core";
import type { ReactNode } from "react";

export interface PageRootProps {
  theme?: "light" | "dark";
}

/**
 * Root preset: renders the `.pagekit__root` wrapper around page content so scoped block CSS matches
 * inside Puck's iframe, the editor preview and public pages alike (roadmap §13.4).
 */
export const pageRoot = {
  fields: {
    theme: { type: "radio" as const, options: [{ label: "Light", value: "light" }, { label: "Dark", value: "dark" }] },
  },
  defaultProps: { theme: "light" as const },
  render: ({ children, theme = "light" }: PageRootProps & { children?: ReactNode }) => (
    <div className={`${PAGEKIT_SCOPE_CLASS} min-h-full bg-pk-bg font-pk-sans text-pk-fg`} data-pk-root="" data-theme={theme}>
      {children}
    </div>
  ),
};
