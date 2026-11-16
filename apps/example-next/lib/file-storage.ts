import { existsSync, readFileSync } from "node:fs";
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { PageEnvelope } from "@pagekitjs/core";
import { ConflictError, memoryStorage, type SiteTheme, type Storage } from "@pagekitjs/persistence";

/**
 * HOST CODE: a JSON-file Storage for a single Next server process. pagekit's reference `memoryStorage` holds the
 * semantics (revisions, conflicts, slugs); every successful write is flushed to disk (tmp file + rename), serialised.
 * Fine for a demo; production hosts implement `Storage` on their database (see example-vite-hono's Drizzle adapter).
 * Preview tokens are delegated to `memoryStorage` and are not written into the JSON file.
 */
export function fileStorage(file: string): Storage {
  const seed = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as PageEnvelope[]) : [];
  const inner = memoryStorage(seed);
  let queue = Promise.resolve();
  const flush = () => {
    queue = queue.then(async () => {
      const ids = (await inner.list({ limit: 500 })).items.map((i) => i.id);
      const pages = (await Promise.all(ids.map((id) => inner.get(id)))).filter(Boolean);
      await mkdir(path.dirname(file), { recursive: true });
      const tmp = `${file}.${process.pid}.tmp`;
      await writeFile(tmp, JSON.stringify(pages, null, 1));
      await rename(tmp, file);
    });
    return queue;
  };
  const write = <A extends unknown[], R>(fn: (...a: A) => Promise<R>) => async (...a: A): Promise<R> => {
    const r = await fn(...a);
    await flush();
    return r;
  };
  // Site theme: a sidecar JSON file (`<file>.theme.json`), same serialised tmp+rename write.
  const themeFile = file.replace(/\.json$/, "") + ".theme.json";
  let site: SiteTheme | null = existsSync(themeFile) ? (JSON.parse(readFileSync(themeFile, "utf8")) as SiteTheme) : null;
  return {
    getTheme: async () => (site ? structuredClone(site) : null),
    async saveTheme(theme, expectedRevision, by) {
      if ((site?.revision ?? 0) !== expectedRevision) throw new ConflictError(`Theme revision is ${site?.revision ?? 0}, not ${expectedRevision}`);
      site = { theme: structuredClone(theme), revision: expectedRevision + 1, updatedAt: new Date().toISOString(), ...(by ? { updatedBy: by } : {}) };
      const snapshot = JSON.stringify(site, null, 1);
      queue = queue.then(async () => {
        await mkdir(path.dirname(themeFile), { recursive: true });
        await writeFile(`${themeFile}.tmp`, snapshot);
        await rename(`${themeFile}.tmp`, themeFile);
      });
      await queue;
      return structuredClone(site);
    },
    get: inner.get,
    getBySlug: inner.getBySlug,
    list: inner.list,
    create: write(inner.create),
    saveDraft: write(inner.saveDraft),
    publish: write(inner.publish),
    delete: write(inner.delete!),
    // History is kept in memory only (lost on restart); a database adapter persists it (see example-vite-hono).
    history: inner.history!,
    getRevision: inner.getRevision!,
    // Preview tokens stay in the memory store (same as history): valid until this process restarts.
    createPreview: (pageId, opts) => inner.createPreview!(pageId, opts),
    readPreview: (token) => inner.readPreview!(token),
    revokePreview: (token) => inner.revokePreview!(token),
  };
}
