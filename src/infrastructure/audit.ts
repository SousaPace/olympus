import type { Db } from "./db";

export type AuditInput = {
  actorType: "USER" | "SERVICE" | "SYSTEM" | "ANONYMOUS";
  actorUserId?: string | null;
  actorUsername?: string | null;
  application?: string;
  entityType: string;
  entityId?: string | null;
  action: string;
  result: "SUCCESS" | "DENIED" | "FAILED";
  reason?: string | null;
  before?: unknown;
  after?: unknown;
  metadata?: unknown;
  requestId?: string | null;
  sessionId?: string | null;
  correlationId?: string | null;
  ip?: string | null;
  userAgent?: string | null;
};

const SECRET_KEYS =
  /^(password|newPassword|currentPassword|password_?hash|token|token_?hash|secret|session_?secret|cookie|authorization)$/i;

/** Defense in depth: secrets never reach the audit trail even if a caller passes them. */
export function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object" && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, SECRET_KEYS.test(k) ? "[REDACTED]" : redact(v)]),
    );
  }
  return value;
}

const json = (v: unknown) => (v === undefined || v === null ? null : JSON.stringify(redact(v)));

/**
 * Appends one event. Pass the SAME transaction client used for the change: if the audit insert
 * fails the change rolls back (no successful administrative change without its audit event).
 * chain_seq, prev_hash, hash and occurred_at are set by the database trigger.
 */
export async function recordAudit(db: Db, e: AuditInput): Promise<string> {
  const res = await db.query<{ event_id: string }>(
    `INSERT INTO audit_event (actor_type, actor_user_id, actor_username, application, entity_type, entity_id,
       action, result, reason, before, after, metadata, request_id, session_id, correlation_id, ip, user_agent, hash)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,'') RETURNING event_id`,
    [
      e.actorType,
      e.actorUserId ?? null,
      e.actorUsername ?? null,
      e.application ?? "olympus",
      e.entityType,
      e.entityId ?? null,
      e.action,
      e.result,
      e.reason ?? null,
      json(e.before),
      json(e.after),
      json(e.metadata),
      e.requestId ?? null,
      e.sessionId ?? null,
      e.correlationId ?? null,
      e.ip ?? null,
      e.userAgent?.slice(0, 300) ?? null,
    ],
  );
  return res.rows[0].event_id;
}
