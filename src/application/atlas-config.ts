/**
 * ATLAS configuration administered from OLYMPUS (owner's decision 2026-12-10: migrate first, then
 * remove from ATLAS tab by tab). Writes go THROUGH ATLAS's own use cases (its business rules,
 * idempotency and audit_log) — OLYMPUS never writes ATLAS's database.
 *
 * Authorization is double: OLYMPUS checks atlas.config.manage for the OLYMPUS user, and ATLAS checks
 * config.manage for the linked ATLAS account (external_identity). Both audits record the change.
 */
import { randomUUID } from "node:crypto";
import { DomainError, type DomainErrorCode } from "@/domain/errors";
import { recordAudit } from "@/infrastructure/audit";
import { postAtlasCommand } from "@/infrastructure/atlas-admin";
import { q, tx } from "@/infrastructure/db";
import { authorize, type Actor } from "./identity";

export const ATLAS_CONFIG_PERMISSION = "atlas.config.manage";

/**
 * Commands OLYMPUS may relay (ATLAS has the same whitelist). ATLAS accounts are administered here too
 * (owner, 2026-12-11: ATLAS loses its Configuración); a single identity for both apps is still F2.
 */
export const ATLAS_COMMANDS = [
  "createReason",
  "updateReason",
  "setReasonActive",
  "createProcess",
  "updateProcess",
  "setProcessActive",
  "createProduct",
  "updateProduct",
  "setProductActive",
  "schedulePrice",
  "cancelPrice",
  "correctPrice",
  "publishRoute",
  "setTarget",
  "scheduleShiftVersion",
  "cancelShiftVersion",
  "setPrintingConfig",
  "createUser",
  "updateUserName",
  "changeUserRole",
  "setUserActive",
  "resetUserPassword",
] as const;
export type AtlasCommand = (typeof ATLAS_COMMANDS)[number];

const KNOWN: ReadonlySet<string> = new Set<DomainErrorCode>(["INVALID_INPUT", "NOT_FOUND", "FORBIDDEN", "STALE_STATE", "CONFLICT", "PROTECTED", "SOURCE_UNAVAILABLE"]);

async function atlasLink(userId: string): Promise<{ baseUrl: string; atlasUserId: string }> {
  const [row] = await q<{ base_url: string | null; status: string; external_id: string | null }>(
    `SELECT a.base_url, a.status, e.external_id FROM application a
       LEFT JOIN external_identity e ON e.application_id = a.id AND e.user_id = $1
      WHERE a.code = 'atlas'`,
    [userId],
  );
  if (!row || row.status !== "ACTIVE" || !row.base_url) {
    throw new DomainError("SOURCE_UNAVAILABLE", "ATLAS no tiene URL configurada o no está activa (Tecnología → Aplicaciones).");
  }
  if (!row.external_id) {
    throw new DomainError("FORBIDDEN", "Tu cuenta de OLYMPUS no está vinculada a un usuario de ATLAS: ATLAS no sabría quién hace el cambio.");
  }
  return { baseUrl: row.base_url, atlasUserId: row.external_id };
}

/**
 * Relays one command. `input.clientActionId` should come from the form (stable across retries of
 * the same submission); without it a new one is generated.
 */
export async function runAtlasCommand(actor: Actor, command: string, rawInput: unknown): Promise<unknown> {
  authorize(actor, ATLAS_CONFIG_PERMISSION);
  if (!(ATLAS_COMMANDS as readonly string[]).includes(command)) throw new DomainError("NOT_FOUND", "Comando de ATLAS desconocido.");
  if (!rawInput || typeof rawInput !== "object" || Array.isArray(rawInput)) throw new DomainError("INVALID_INPUT", "Datos no válidos.");
  const input = { ...(rawInput as Record<string, unknown>) };
  if (typeof input.clientActionId !== "string" || !/^[0-9a-f-]{36}$/.test(input.clientActionId)) input.clientActionId = randomUUID();

  const link = await atlasLink(actor.userId);
  const call = await postAtlasCommand(link.baseUrl, command, link.atlasUserId, {
    input,
    olympus: { userId: actor.userId, username: actor.username, requestId: actor.requestId },
  });

  const result = !call.delivered ? "FAILED" : call.reply.ok ? "SUCCESS" : call.status === 401 || call.status === 403 ? "DENIED" : "FAILED";
  await tx((db) =>
    recordAudit(db, {
      actorType: "USER",
      actorUserId: actor.userId,
      actorUsername: actor.username,
      requestId: actor.requestId,
      sessionId: actor.sessionId,
      ip: actor.ip,
      userAgent: actor.userAgent,
      application: "atlas",
      entityType: "atlas_config",
      entityId: String(input.userId ?? input.username ?? input.reasonId ?? input.processId ?? input.productId ?? input.priceId ?? input.versionId ?? input.partNumber ?? input.code ?? command),
      action: `ATLAS_${command}`,
      result,
      reason: typeof input.reason === "string" ? input.reason : null,
      after: input,
      metadata: {
        command,
        clientActionId: input.clientActionId,
        atlasUserId: link.atlasUserId,
        ...(call.delivered ? { httpStatus: call.status, atlas: call.reply.ok ? call.reply.data : call.reply.error } : { undelivered: call.reason }),
      },
    }),
  );

  if (!call.delivered) {
    throw new DomainError("SOURCE_UNAVAILABLE", `${call.reason} No se pudo confirmar si ATLAS aplicó el cambio; reintentar es seguro (no se duplica).`, {
      clientActionId: input.clientActionId,
    });
  }
  if (!call.reply.ok) {
    const { code, message } = call.reply.error;
    if (call.status === 401) throw new DomainError("FORBIDDEN", "ATLAS rechazó la credencial de servicio de OLYMPUS (token).");
    throw new DomainError(KNOWN.has(code) ? (code as DomainErrorCode) : "CONFLICT", `ATLAS: ${message}`);
  }
  return call.reply.data;
}
