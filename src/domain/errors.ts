/** Business errors: their message is safe to show to the administrator as is. */
export type DomainErrorCode =
  | "INVALID_INPUT"
  | "NOT_FOUND"
  | "FORBIDDEN"
  | "STALE_STATE"
  | "CONFLICT"
  | "PROTECTED"
  | "REAUTH_REQUIRED"
  | "SOURCE_UNAVAILABLE";

export class DomainError extends Error {
  constructor(
    readonly code: DomainErrorCode,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "DomainError";
  }
}

export const isDomainError = (e: unknown): e is DomainError => e instanceof DomainError;

export const stale = () =>
  new DomainError(
    "STALE_STATE",
    "Otro usuario modificó este registro mientras lo editabas. Recarga la página para ver la versión actual.",
  );
