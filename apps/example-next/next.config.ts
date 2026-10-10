import path from "node:path";
import type { NextConfig } from "next";

const monorepo = path.resolve(import.meta.dirname, "../..");
const config: NextConfig = {
  // Workspace packages are symlinked from the monorepo root; published @pagekitjs/* need none of this.
  turbopack: { root: monorepo },
  outputFileTracingRoot: monorepo,
  reactStrictMode: true,
};
export default config;
