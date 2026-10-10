import { existsSync, readFileSync } from "node:fs";
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { PageEnvelope } from "@pagekit/core";
import { memoryStorage, type Storage } from "@pagekit/persistence";

/**
 * HOST CODE: a JSON-file Storage for a single Next server process. pagekit's reference `memoryStorage` holds the
 * semantics (revisions, conflicts, slugs); every successful write is flushed to disk (tmp file + rename), serialised.
 * Fine for a demo; production hosts implement `Storage` on their database (see example-vite-hono's Drizzle adapter).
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
  return {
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
  };
}
