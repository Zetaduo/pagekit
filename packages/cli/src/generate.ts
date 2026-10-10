import { existsSync, watch as fsWatch, type FSWatcher } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { renderModules } from "./codegen";
import { loadConfig, type PagekitConfig, type ResolvedConfig } from "./config";
import { discover, formatProblem, ManifestError, type Discovery } from "./discover";

export interface RunOptions {
  cwd?: string;
  /** Path to a config file (default: pagekit.config.* in cwd). */
  config?: string;
  /** Inline config, merged over the file. */
  overrides?: PagekitConfig;
}
export interface GenerateResult extends Discovery {
  config: ResolvedConfig;
  /** Files whose content changed (unchanged files are not rewritten, so watchers/HMR don't loop). */
  written: string[];
}

async function writeIfChanged(file: string, content: string): Promise<boolean> {
  if (existsSync(file) && (await readFile(file, "utf8")) === content) return false;
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, content);
  return true;
}

/** Discover, validate and write the registry modules. */
export async function generate(opts: RunOptions = {}): Promise<GenerateResult> {
  const config = await loadConfig(opts);
  const d = await discover(config);
  const g = renderModules(config, d);
  const written: string[] = [];
  if (await writeIfChanged(config.out, g.editor)) written.push(config.out);
  if (config.renderOut && g.render !== null && (await writeIfChanged(config.renderOut, g.render))) written.push(config.renderOut);
  return { ...d, config, written };
}

/** Validate without writing (CI). Throws ManifestError with file:line problems. */
export async function validate(opts: RunOptions = {}): Promise<Discovery & { config: ResolvedConfig }> {
  const config = await loadConfig(opts);
  return { ...(await discover(config)), config };
}

/** `generate --check`: fail when the committed generated files are stale. */
export async function check(opts: RunOptions = {}): Promise<{ stale: string[]; config: ResolvedConfig }> {
  const config = await loadConfig(opts);
  const g = renderModules(config, await discover(config));
  const stale: string[] = [];
  const cmp = async (file: string, content: string) => {
    if (!existsSync(file) || (await readFile(file, "utf8")) !== content) stale.push(file);
  };
  await cmp(config.out, g.editor);
  if (config.renderOut && g.render !== null) await cmp(config.renderOut, g.render);
  return { stale, config };
}

export interface Watcher {
  /** Resolves after the first generate (rejects never: errors go to onError). */
  ready: Promise<void>;
  close(): void;
}
export interface WatchOptions extends RunOptions {
  onGenerate?: (r: GenerateResult) => void;
  /** Invalid manifests keep the last good output and report here. */
  onError?: (e: unknown) => void;
  debounceMs?: number;
}

/**
 * Regenerate on any change under the blocks/fields dirs (and the config file). Writes only when output changes,
 * keeps the last good output while a manifest is broken.
 */
export function watch(opts: WatchOptions = {}): Watcher {
  const watchers: FSWatcher[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = Promise.resolve();
  let closed = false;
  const onError = opts.onError ?? ((e) => console.error(e instanceof Error ? e.message : e));
  const run = () => {
    running = running.then(async () => {
      if (closed) return;
      try {
        const r = await generate(opts);
        opts.onGenerate?.(r);
      } catch (e) {
        onError(e);
      }
    });
    return running;
  };
  const schedule = (_e: string, file: string | Buffer | null) => {
    if (file && /pagekit\.generated/.test(String(file))) return;
    clearTimeout(timer);
    timer = setTimeout(() => void run(), opts.debounceMs ?? 80);
  };
  const ready = (async () => {
    const config = await loadConfig(opts);
    for (const dir of [config.blocksDir, config.fieldsDir]) {
      await mkdir(dir, { recursive: true });
      if (closed) return;
      watchers.push(fsWatch(dir, { recursive: true }, schedule));
    }
    if (config.configFile) watchers.push(fsWatch(config.configFile, schedule));
    await run();
  })().catch(onError);
  return {
    ready,
    close() {
      closed = true;
      clearTimeout(timer);
      for (const w of watchers) w.close();
    },
  };
}

export { ManifestError, formatProblem };
