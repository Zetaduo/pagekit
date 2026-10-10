export type PersistenceErrorCode = "conflict" | "not_found" | "unauthorized" | "forbidden" | "validation" | "error";

/**
 * Errors every Transport/Storage throws so the editor can show the right UI whatever the host implementation.
 * `code` survives duplicate package copies and serialisation; prefer `ConflictError.is(e)` over `instanceof`.
 */
export class PersistenceError extends Error {
  readonly status: number;
  readonly code: PersistenceErrorCode;
  constructor(message: string, status: number, code: PersistenceErrorCode = "error") {
    super(message);
    this.name = new.target.name;
    this.status = status;
    this.code = code;
  }
  static is(e: unknown): e is PersistenceError {
    return e instanceof PersistenceError || (!!e && typeof e === "object" && typeof (e as { code?: unknown }).code === "string" && typeof (e as { status?: unknown }).status === "number");
  }
}
const has = (e: unknown, code: PersistenceErrorCode) => e instanceof PersistenceError ? e.code === code : PersistenceError.is(e) && e.code === code;

export class ConflictError extends PersistenceError {
  constructor(message = "Revision conflict") { super(message, 409, "conflict"); }
  static override is(e: unknown): e is ConflictError { return has(e, "conflict"); }
}
export class NotFoundError extends PersistenceError {
  constructor(message = "Page not found") { super(message, 404, "not_found"); }
  static override is(e: unknown): e is NotFoundError { return has(e, "not_found"); }
}
export class UnauthorizedError extends PersistenceError {
  constructor(message = "Unauthorized") { super(message, 401, "unauthorized"); }
  static override is(e: unknown): e is UnauthorizedError { return has(e, "unauthorized"); }
}
export class ForbiddenError extends PersistenceError {
  constructor(message = "Forbidden") { super(message, 403, "forbidden"); }
  static override is(e: unknown): e is ForbiddenError { return has(e, "forbidden"); }
}
export class ValidationError extends PersistenceError {
  constructor(message = "Invalid request", readonly issues: Array<{ path: string; message: string }> = []) { super(message, 400, "validation"); }
  static override is(e: unknown): e is ValidationError { return has(e, "validation"); }
}

/** Rebuild the right error class from an HTTP status (+ JSON error body). */
export function errorFromStatus(status: number, body?: { error?: string; issues?: Array<{ path: string; message: string }> }): PersistenceError {
  const msg = body?.error;
  if (status === 409 || status === 412) return new ConflictError(msg);
  if (status === 404) return new NotFoundError(msg);
  if (status === 401) return new UnauthorizedError(msg);
  if (status === 403) return new ForbiddenError(msg);
  if (status === 400 || status === 422) return new ValidationError(msg, body?.issues ?? []);
  return new PersistenceError(msg ?? `Request failed: ${status}`, status);
}
