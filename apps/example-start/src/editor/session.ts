const KEY = "pagekit.editorToken";

/** Browser-held copy of the bearer the operator typed. Not set by the server. */
export function readEditorToken(): string | null {
  if (typeof sessionStorage === "undefined") return null;
  const value = sessionStorage.getItem(KEY);
  return value && value.length > 0 ? value : null;
}

export function writeEditorToken(token: string | null): void {
  if (typeof sessionStorage === "undefined") return;
  if (token && token.length > 0) sessionStorage.setItem(KEY, token);
  else sessionStorage.removeItem(KEY);
}
