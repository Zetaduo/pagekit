/* Readable validation messages (Phase 7): zod's union failures default to "Invalid input" at the union's path. */

export interface FlatIssue { path: string; message: string }
interface RawIssue { code?: string; path?: ReadonlyArray<PropertyKey | { key: PropertyKey }>; message: string; errors?: RawIssue[][]; expected?: unknown; values?: unknown[] }

const seg = (p: PropertyKey | { key: PropertyKey }) => String(typeof p === "object" && p !== null && "key" in p ? p.key : p);
const join = (base: string, p: ReadonlyArray<PropertyKey | { key: PropertyKey }> = []) => [base, ...p.map(seg)].filter(Boolean).join(".");

/**
 * Flatten zod / Standard Schema issues into `{ path, message }`, explaining unions: when one branch got further
 * (deeper issue paths) its issues are reported; when every branch failed at the same place, the alternatives are
 * listed ("expected one of: …").
 */
export function flattenIssues(issues: ReadonlyArray<RawIssue>, base = ""): FlatIssue[] {
  const out: FlatIssue[] = [];
  for (const i of issues) {
    const path = join(base, i.path);
    if (i.code === "invalid_union" && i.errors?.length) {
      const branches = i.errors.map((b) => flattenIssues(b, path)).filter((b) => b.length);
      if (!branches.length) { out.push({ path, message: i.message }); continue; }
      const depth = (b: FlatIssue[]) => Math.max(...b.map((x) => x.path.split(".").length));
      const best = Math.max(...branches.map(depth));
      const deepest = branches.filter((b) => depth(b) === best);
      if (best > (path ? path.split(".").length : 0) && deepest.length === 1) { out.push(...deepest[0]!); continue; }
      const alts = [...new Set(branches.flat().map((x) => (x.path === path ? x.message : `${x.path.slice(path.length + (path ? 1 : 0))}: ${x.message}`)))];
      const m = alts.map((a) => /^Invalid input: expected (.+), received (.+)$/.exec(a));
      if (m.every(Boolean) && new Set(m.map((x) => x![2])).size === 1) {
        out.push({ path, message: `Invalid input: expected ${[...new Set(m.map((x) => x![1]))].join(" | ")}, received ${m[0]![2]}` });
      } else {
        out.push({ path, message: `no variant matched; expected one of: ${alts.map((a) => a.replace(/^Invalid input: /, "")).join(" | ")}` });
      }
      continue;
    }
    out.push({ path, message: i.message });
  }
  return out;
}
