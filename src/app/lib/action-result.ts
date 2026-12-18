import "server-only";
import { randomUUID } from "node:crypto";
import { isDomainError, type DomainErrorCode } from "@/domain/errors";
import { log } from "@/infrastructure/logger";

export type ActionError = {
  code: DomainErrorCode | "UNAUTHENTICATED" | "INTERNAL";
  message: string;
  fields?: Record<string, string>;
};
export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: ActionError };

/**
 * Wraps a server action: business errors go back as they are (safe to show), unexpected ones only
 * to the server log, with a reference the administrator can report.
 */
export async function runAction<T>(name: string, fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    if (isDomainError(e)) {
      const fields = (e.details as { fields?: Record<string, string> } | undefined)?.fields;
      if (e.code === "FORBIDDEN" || e.code === "PROTECTED") log.warn("action refused", { action: name, code: e.code, message: e.message });
      return { ok: false, error: { code: e.code, message: e.message, fields } };
    }
    const ref = randomUUID().slice(0, 8);
    log.error("action failed", { action: name, ref, error: e });
    return {
      ok: false,
      error: { code: "INTERNAL", message: `No se pudo completar la operación. Si se repite, reporta la referencia ${ref}.` },
    };
  }
}

export const UNAUTHENTICATED: ActionResult<never> = {
  ok: false,
  error: { code: "UNAUTHENTICATED", message: "Tu sesión terminó. Inicia sesión de nuevo." },
};
