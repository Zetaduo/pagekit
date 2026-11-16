/**
 * Browser calls from the public site (a different origin) need these headers.
 * Same-origin editor requests are unchanged when `allow` is empty.
 * `allow` is a comma-separated list of origins. `*` reflects the request origin.
 */
export function withCors(handler: (req: Request) => Promise<Response>, allow: string | undefined): (req: Request) => Promise<Response> {
  const list = (allow ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!list.length) return handler;
  return async (req) => {
    const origin = req.headers.get("origin");
    const ok = !!origin && (list.includes("*") || list.includes(origin));
    const headers = new Headers();
    if (ok && origin) {
      headers.set("access-control-allow-origin", origin);
      headers.set("vary", "origin");
      headers.set("access-control-allow-methods", "GET, POST, PUT, DELETE, OPTIONS");
      headers.set("access-control-allow-headers", "authorization, content-type, if-match");
      headers.set("access-control-max-age", "600");
    }
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
    const res = await handler(req);
    if (!ok) return res;
    const out = new Headers(res.headers);
    headers.forEach((value, key) => out.set(key, value));
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: out });
  };
}
