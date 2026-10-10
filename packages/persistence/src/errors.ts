export class PersistenceError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = new.target.name;
    this.status = status;
  }
}
export class ConflictError extends PersistenceError {
  constructor(message = "Revision conflict") { super(message, 409); }
}
export class NotFoundError extends PersistenceError {
  constructor(message = "Page not found") { super(message, 404); }
}
export class UnauthorizedError extends PersistenceError {
  constructor(message = "Unauthorized") { super(message, 401); }
}
