import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { validateAsset, type AssetStore } from "@pagekitjs/persistence";

const EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif", "image/svg+xml": "svg", "image/avif": "avif" };

/** HOST CODE: uploads to a local folder served at `/uploads/*`. A real host would use S3/R2/GCS here. */
export function diskAssetStore(dir: string, publicPath = "/uploads"): AssetStore {
  return {
    async upload(file) {
      validateAsset(file, { maxBytes: 8 * 1024 * 1024, accept: Object.keys(EXT) });
      await mkdir(dir, { recursive: true });
      const name = `${crypto.randomUUID()}.${EXT[file.type] ?? "bin"}`;
      await writeFile(path.join(dir, name), new Uint8Array(await file.arrayBuffer()));
      const alt = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
      return { src: `${publicPath}/${name}`, ...(alt ? { alt } : {}) };
    },
  };
}
