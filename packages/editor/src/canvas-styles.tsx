"use client";
import type { Plugin } from "@puckeditor/core";
import { useEffect, type ReactNode } from "react";

export interface CanvasStylesOptions {
  /**
   * Puck mirrors every host stylesheet into the canvas iframe. `false` removes the mirrored HOST styles, keeping
   * Puck's and pagekit's (see `keep`), so a host's global CSS can't reach the canvas. Default true.
   */
  syncHostStyles?: boolean;
  /** Extra stylesheets (URLs) injected into the canvas, e.g. a host's page CSS or `@pagekitjs/blocks/styles.css?url`. */
  stylesheets?: string[];
  /** Which mirrored `<style>`/`<link>` nodes to keep when `syncHostStyles: false`. Default: Puck and pagekit CSS. */
  keep?: (el: HTMLStyleElement | HTMLLinkElement) => boolean;
}

const MARK = "data-pagekit-canvas";
/** Default keep rule: the node is (or bundles) Puck or pagekit CSS. */
export function isEditorStylesheet(el: HTMLStyleElement | HTMLLinkElement): boolean {
  const id = `${el.getAttribute("data-vite-dev-id") ?? ""} ${el instanceof HTMLLinkElement ? el.href : ""}`;
  if (/@puckeditor|@pagekit|puck\.css|pagekit/i.test(id)) return true;
  const text = el.textContent ?? "";
  return /\.pagekit__root|_DropZone|--puck-/.test(text.slice(0, 200_000));
}

function CanvasStyles({ children, document: doc, opts }: { children: ReactNode; document?: Document | undefined; opts: CanvasStylesOptions }) {
  const sheets = (opts.stylesheets ?? []).join("\n");
  useEffect(() => {
    if (!doc) return;
    const head = doc.head;
    const added = sheets ? sheets.split("\n").map((href) => {
      const l = doc.createElement("link");
      l.rel = "stylesheet";
      l.href = href;
      l.setAttribute(MARK, "");
      head.append(l);
      return l;
    }) : [];
    if (opts.syncHostStyles !== false) return () => added.forEach((l) => l.remove());
    const keep = opts.keep ?? isEditorStylesheet;
    const prune = () => {
      head.querySelectorAll<HTMLStyleElement | HTMLLinkElement>("style, link[rel=stylesheet]").forEach((el) => {
        if (!el.hasAttribute(MARK) && !keep(el)) el.remove();
      });
    };
    prune();
    // Puck keeps mirroring host style changes (HMR, lazy CSS): prune again on every head mutation.
    const mo = new MutationObserver(prune);
    mo.observe(head, { childList: true });
    return () => { mo.disconnect(); added.forEach((l) => l.remove()); };
  }, [doc, sheets, opts.syncHostStyles, opts.keep]);
  return <>{children}</>;
}

/** Puck plugin controlling which styles reach the canvas iframe (Phase 7 CSS hardening). */
export function createCanvasStylesPlugin(opts: CanvasStylesOptions): Plugin {
  return {
    name: "pagekit-canvas-styles",
    overrides: { iframe: ({ children, document }: { children: ReactNode; document?: Document }) => <CanvasStyles document={document} opts={opts}>{children}</CanvasStyles> } as Plugin["overrides"],
  };
}
