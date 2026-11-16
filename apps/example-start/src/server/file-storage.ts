import { existsSync, readFileSync } from "node:fs";
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { PageEnvelope } from "@pagekitjs/core";
import { ConflictError, memoryStorage, type SiteTheme, type Storage } from "@pagekitjs/persistence";

/**
 * JSON-file Storage for one admin process. Revisions and conflicts come from `memoryStorage`.
 * Preview tokens stay in that memory store (they are not written to the JSON file) and last until restart.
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
  const write = <A extends unknown[], R>(fn: (...args: A) => Promise<R>) => async (...args: A): Promise<R> => {
    const result = await fn(...args);
    await flush();
    return result;
  };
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
    history: inner.history!,
    getRevision: inner.getRevision!,
    createPreview: (pageId, opts) => inner.createPreview!(pageId, opts),
    readPreview: (token) => inner.readPreview!(token),
    revokePreview: (token) => inner.revokePreview!(token),
  };
}
