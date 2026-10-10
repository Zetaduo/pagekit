import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

/** `pagekit.config.{ts,mts,mjs,js,json}` — every key optional. */
export interface PagekitConfig {
  /** Folder roots, relative to the config file. */
  dirs?: { blocks?: string; fields?: string };
  /** Editor registry module (imports field UIs). Default `src/pagekit/pagekit.generated.ts`. */
  out?: string;
  /** Render-only registry module (no field UIs). Default: `out` with `.render.ts`. `false` to skip. */
  renderOut?: string | false;
  /** Custom field types provided by presets (not discovered here). Default: the `@pagekitjs/fields` defaults. */
  knownFieldTypes?: string[];
  /** Components provided by presets, so `slot.allow`/`disallow` can reference them without a warning. */
  knownComponents?: string[];
  /**
   * Augment `@pagekitjs/core`'s `Register` with the generated `PagekitProps` (typed `PagekitData`). `extend` adds prop maps
   * of preset blocks: `["@pagekitjs/blocks#BasicBlocksProps"]`. Default `true` (no extends); `false` to skip.
   */
  register?: boolean | { extend?: string[] };
  /** Extension appended to generated import paths: "" (bundlers, default) or ".js"/".tsx" for runtimes that need it. */
  importExtension?: "" | ".js" | ".ts" | ".tsx";
}

export interface ResolvedConfig {
  cwd: string;
  configFile: string | null;
  blocksDir: string;
  fieldsDir: string;
  out: string;
  renderOut: string | null;
  knownFieldTypes: string[];
  knownComponents: string[] | null;
  importExtension: string;
  register: { extend: string[] } | null;
}

export const defineConfig = (c: PagekitConfig): PagekitConfig => c;

export const DEFAULT_FIELD_TYPES = ["color", "image", "link", "icon", "spacing"];
const CANDIDATES = ["pagekit.config.ts", "pagekit.config.mts", "pagekit.config.mjs", "pagekit.config.js", "pagekit.config.json"];

export async function loadConfig(opts: { cwd?: string; config?: string; overrides?: PagekitConfig } = {}): Promise<ResolvedConfig> {
  const cwd = path.resolve(opts.cwd ?? process.cwd());
  const file = opts.config ? path.resolve(cwd, opts.config) : (CANDIDATES.map((c) => path.join(cwd, c)).find(existsSync) ?? null);
  let user: PagekitConfig = {};
  if (file) {
    if (!existsSync(file)) throw new Error(`pagekit: config file not found: ${file}`);
    if (file.endsWith(".json")) user = JSON.parse(await readFile(file, "utf8")) as PagekitConfig;
    else {
      try {
        const mod = (await import(`${pathToFileURL(file).href}?t=${Date.now()}`)) as { default?: PagekitConfig };
        user = mod.default ?? (mod as PagekitConfig);
      } catch (e) {
        const hint = /\.m?ts$/.test(file) ? " (TypeScript configs need Bun or Node ≥ 22.18; use pagekit.config.mjs/json otherwise)" : "";
        throw new Error(`pagekit: could not load ${path.basename(file)}${hint}: ${(e as Error).message}`);
      }
    }
  }
  const c = { ...user, ...opts.overrides, dirs: { ...user.dirs, ...opts.overrides?.dirs } };
  const base = file ? path.dirname(file) : cwd;
  const out = path.resolve(base, c.out ?? "src/pagekit/pagekit.generated.ts");
  return {
    cwd: base,
    configFile: file,
    blocksDir: path.resolve(base, c.dirs.blocks ?? "src/pagekit/blocks"),
    fieldsDir: path.resolve(base, c.dirs.fields ?? "src/pagekit/fields"),
    out,
    renderOut: c.renderOut === false ? null : path.resolve(base, c.renderOut ?? out.replace(/(\.generated)?\.tsx?$/, ".generated.render.ts")),
    knownFieldTypes: c.knownFieldTypes ?? DEFAULT_FIELD_TYPES,
    knownComponents: c.knownComponents ?? null,
    importExtension: c.importExtension ?? "",
    register: c.register === false ? null : { extend: typeof c.register === "object" ? (c.register.extend ?? []) : [] },
  };
}
