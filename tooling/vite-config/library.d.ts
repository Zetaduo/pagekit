import type { UserConfig } from "vite";
export declare const PAGEKIT_SCOPE: ".pagekit__root";
export declare function pagekitLibrary(opts: {
  entry: Record<string, string>;
  external?: (string | RegExp)[];
}): UserConfig;
