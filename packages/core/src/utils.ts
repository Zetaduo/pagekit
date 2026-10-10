export const titleCase = (v: string): string =>
  v
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();

export const pascalCase = (v: string): string =>
  v.replace(/(^|[-_\s]+)(\w)/g, (_m, _s: string, c: string) => c.toUpperCase());

export function mapValues<T, U>(obj: Record<string, T>, fn: (v: T, k: string) => U): Record<string, U> {
  const out: Record<string, U> = {};
  for (const [k, v] of Object.entries(obj)) out[k] = fn(v, k);
  return out;
}

export function omit<T extends Record<string, unknown>>(obj: T, keys: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) if (!keys.includes(k) && v !== undefined) out[k] = v;
  return out;
}

/** Drop keys whose value is undefined (keeps Puck configs clean and snapshot-stable). */
export function compact<T extends Record<string, unknown>>(obj: T): T {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as T;
}

/** `"{{label}} – {{href}}"` → (item) => string. Missing keys render as "". */
export function template(src: string): (item: Record<string, unknown> | undefined, index?: number) => string {
  return (item, index) => {
    const out = src.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_m, key: string) => {
      const v = key.split(".").reduce<unknown>((acc, k) => (acc && typeof acc === "object" ? (acc as Record<string, unknown>)[k] : undefined), item);
      return v === undefined || v === null ? "" : String(v);
    });
    return out.trim() || `Item ${(index ?? 0) + 1}`;
  };
}
