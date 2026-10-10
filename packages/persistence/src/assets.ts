import type { AssetResult, AssetStore } from "./contracts";
import { PersistenceError } from "./errors";

export interface InlineAssetOptions {
  /** Reject files larger than this (bytes). Default 2 MB: inline data URLs bloat page JSON. */
  maxBytes?: number;
  /** Allowed MIME prefixes. Default images only. */
  accept?: string[];
}

const toDataUrl = async (file: File): Promise<string> => {
  const buf = new Uint8Array(await file.arrayBuffer());
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return `data:${file.type || "application/octet-stream"};base64,${btoa(bin)}`;
};

/** Natural size of an image, when the runtime can decode it (browsers). Undefined elsewhere. */
export async function imageSize(file: Blob): Promise<{ width: number; height: number } | undefined> {
  if (typeof createImageBitmap !== "function") return undefined;
  try {
    const bmp = await createImageBitmap(file);
    const size = { width: bmp.width, height: bmp.height };
    bmp.close?.();
    return size;
  } catch {
    return undefined;
  }
}

export function validateAsset(file: File, o: InlineAssetOptions = {}): void {
  const accept = o.accept ?? ["image/"];
  if (!accept.some((a) => (file.type || "").startsWith(a))) throw new PersistenceError(`Unsupported file type "${file.type || "unknown"}"`, 415);
  const max = o.maxBytes ?? 2 * 1024 * 1024;
  if (file.size > max) throw new PersistenceError(`File is larger than ${Math.round(max / 1024)} KB`, 413);
}

/**
 * Stores uploads inline as data URLs. Zero-backend reference adapter for demos, the playground and
 * `localStorageTransport`. Real hosts implement `AssetStore` against object storage (S3, R2, disk…).
 */
export function inlineAssetStore(o: InlineAssetOptions = {}): AssetStore {
  return {
    async upload(file) {
      validateAsset(file, o);
      const [src, size] = await Promise.all([toDataUrl(file), imageSize(file)]);
      const out: AssetResult = { src, ...(size ?? {}) };
      const alt = file.name?.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
      if (alt) out.alt = alt;
      return out;
    },
  };
}
