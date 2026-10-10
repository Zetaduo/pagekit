import type { UserConfig } from "vite";
export declare const PAGEKIT_SCOPE: ".pagekit__root";
export declare function pagekitLibrary(opts: {
  entry: Record<string, string>;
  /** Package CSS entry (e.g. "src/styles.css"); compiled to dist/styles.css without a JS import. */
  css?: string;
  external?: (string | RegExp)[];
}): UserConfig;
