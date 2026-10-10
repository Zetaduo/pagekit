"use client";
import type { ComponentConfig, Config } from "@puckeditor/core";
import { Component, type ReactNode } from "react";

/** Catches a block's render error so one broken block doesn't blank the canvas (Phase 7). */
export class BlockErrorBoundary extends Component<{ type: string; children: ReactNode; onError?: ((type: string, e: unknown) => void) | undefined }, { error: Error | null; key: unknown }> {
  override state = { error: null as Error | null, key: undefined as unknown };
  static getDerivedStateFromError(error: Error) { return { error }; }
  override componentDidCatch(e: unknown) { this.props.onError?.(this.props.type, e); }
  // Retry on the next prop change (the user may have just fixed the prop that broke it).
  override componentDidUpdate(prev: { children: ReactNode }) { if (this.state.error && prev.children !== this.props.children) this.setState({ error: null }); }
  override render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" data-pk-block-error={this.props.type} style={{ padding: 12, margin: 4, border: "1px dashed #d92d20", borderRadius: 6, background: "#fff5f4", color: "#7a1a12", font: "13px/1.4 ui-sans-serif, system-ui, sans-serif" }}>
        <strong>{this.props.type}</strong> failed to render: {this.state.error.message || String(this.state.error)}
      </div>
    );
  }
}

/** Wrap every component render (and root) of an editor config in a `BlockErrorBoundary`. */
export function withErrorBoundaries(config: Config, onError?: (type: string, e: unknown) => void): Config {
  const wrap = (type: string, c: ComponentConfig): ComponentConfig => {
    const Render = c.render as (p: unknown) => ReactNode;
    return { ...c, render: (p: unknown) => <BlockErrorBoundary type={type} onError={onError}><Render {...(p as object)} /></BlockErrorBoundary> } as ComponentConfig;
  };
  const components = Object.fromEntries(Object.entries(config.components).map(([k, c]) => [k, wrap(k, c as ComponentConfig)]));
  return { ...config, components } as Config;
}
