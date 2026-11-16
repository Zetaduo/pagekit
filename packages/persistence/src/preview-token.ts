/** Default lifetime of a draft preview token (15 minutes). */
export const DEFAULT_PREVIEW_TTL_MS = 15 * 60 * 1000;
/** Longest lifetime `createPreview` and the reference handler accept (24 hours). */
export const MAX_PREVIEW_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * URL-safe token shape: 43–128 chars (32 bytes of base64url is 43). Shorter strings are rejected before
 * any lookup so a page id cannot be tried as a token.
 */
export const PREVIEW_TOKEN_RE = /^[A-Za-z0-9_-]{43,128}$/;

export function isPreviewToken(token: string): boolean {
  return PREVIEW_TOKEN_RE.test(token);
}

export function isPreviewTtl(ttlMs: number): boolean {
  return Number.isInteger(ttlMs) && ttlMs >= 1 && ttlMs <= MAX_PREVIEW_TTL_MS;
}

/** 32 cryptographically random bytes, base64url, no padding. */
export function mintPreviewToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

/** SHA-256 hex. Store this, not the bearer token. */
export async function hashPreviewToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  let hex = "";
  for (const b of new Uint8Array(digest)) hex += b.toString(16).padStart(2, "0");
  return hex;
}
