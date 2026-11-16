import path from "node:path";
import type { NextConfig } from "next";

const monorepo = path.resolve(import.meta.dirname, "../..");
const editorOrigin = process.env.PAGEKIT_EDITOR_ORIGIN;
const config: NextConfig = {
  // Workspace packages are symlinked from the monorepo root; published @pagekitjs/* need none of this.
  turbopack: { root: monorepo },
  outputFileTracingRoot: monorepo,
  reactStrictMode: true,
  // The content API can store any image URL. The optimizer would need each host in remotePatterns.
  images: { unoptimized: true },
  async headers() {
    if (!editorOrigin) return [];
    return [
      {
        source: "/preview/:path*",
        headers: [{ key: "Content-Security-Policy", value: `frame-ancestors 'self' ${editorOrigin}` }],
      },
    ];
  },
};
export default config;
