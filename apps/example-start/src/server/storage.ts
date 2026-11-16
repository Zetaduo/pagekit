import path from "node:path";
import type { Storage } from "@pagekitjs/persistence";
import { fileStorage } from "./file-storage";
import { seedDemo } from "./seed";

const g = globalThis as { __pkAdminStorage?: Promise<Storage> };

/** One Storage for the admin process (the API route and the server functions share it). */
export function getStorage(): Promise<Storage> {
  g.__pkAdminStorage ??= (async () => {
    const file = process.env.PAGEKIT_DATA ? path.resolve(process.env.PAGEKIT_DATA) : path.join(process.cwd(), ".data", "pages.json");
    const storage = fileStorage(file);
    await seedDemo(storage);
    return storage;
  })();
  return g.__pkAdminStorage;
}
