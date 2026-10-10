import { mkdirSync } from "node:fs";
import path from "node:path";
import { createClient } from "@libsql/client";
import { createApp } from "./app";
import { seedIfEmpty } from "./seed";
import { drizzleStorage } from "./storage";

// HOST CODE: Bun entry. Env: PORT, DB_PATH (SQLite file), UPLOADS_DIR, EDITOR_TOKEN.
const root = path.resolve(import.meta.dirname, "..");
const dbPath = path.resolve(process.env.DB_PATH ?? path.join(root, "data/pages.db"));
mkdirSync(path.dirname(dbPath), { recursive: true });
const storage = await drizzleStorage(createClient({ url: `file:${dbPath}` }));
await seedIfEmpty(storage);

const app = createApp({
  storage,
  token: process.env.EDITOR_TOKEN ?? "dev-token",
  uploadsDir: path.resolve(process.env.UPLOADS_DIR ?? path.join(root, "data/uploads")),
  distDir: path.join(root, "dist"),
});
const server = Bun.serve({ port: Number(process.env.PORT ?? 4300), hostname: process.env.HOST ?? "127.0.0.1", fetch: app.fetch });
console.log(`example-vite-hono: http://${server.hostname}:${server.port}/edit  (db ${path.relative(root, dbPath)})`);
