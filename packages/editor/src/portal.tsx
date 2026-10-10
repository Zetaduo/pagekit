"use client";
import { PAGEKIT_PORTAL_CLASS, PAGEKIT_SCOPE_CLASS } from "@pagekitjs/core";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const PortalContext = createContext<HTMLElement | null>(null);

/**
 * Appends a scoped `.pagekit__root.pagekit__portal-root` container to document.body.
 * Every pagekit dialog/popover/menu must portal INTO this container, never into document.body.
 */
export function PagekitPortalProvider({ theme = "light", children }: { theme?: "light" | "dark"; children: ReactNode }) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const node = document.createElement("div");
    node.className = `${PAGEKIT_SCOPE_CLASS} ${PAGEKIT_PORTAL_CLASS}`;
    node.dataset.theme = theme;
    document.body.appendChild(node);
    setEl(node);
    return () => node.remove();
  }, [theme]);
  return <PortalContext.Provider value={el}>{children}</PortalContext.Provider>;
}

export function usePortalContainer(): HTMLElement | null {
  return useContext(PortalContext);
}
