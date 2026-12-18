/** Audit trail queries (read-only: the table is append-only at the database level). */
import { P } from "@/domain/permissions";
import { PLANT_TIME_ZONE } from "@/domain/plant-time";
import { recordAudit } from "@/infrastructure/audit";
import { q, tx } from "@/infrastructure/db";
import { authorize, type Actor } from "./identity";

export type AuditRow = {
  event_id: string;
  chain_seq: string;
  occurred_at: Date;
  actor_type: string;
  actor_user_id: string | null;
  actor_username: string | null;
  application: string;
  entity_type: string;
  entity_id: string | null;
  action: string;
  result: "SUCCESS" | "DENIED" | "FAILED";
  reason: string | null;
  before: unknown;
  after: unknown;
  metadata: unknown;
  request_id: string | null;
  ip: string | null;
};

export type AuditFilter = {
  text?: string;
  actor?: string;
  entityType?: string;
  entityId?: string;
  action?: string;
  result?: string;
  from?: string;
  to?: string;
  page?: number;
};

export const AUDIT_PAGE_SIZE = 50;

const isoDay = (v: string | undefined) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

export async function searchAudit(actor: Actor, f: AuditFilter): Promise<{ rows: AuditRow[]; total: number; page: number }> {
  authorize(actor, P.auditRead);
  const page = Math.max(1, Math.floor(f.page ?? 1));
  const params = [
    f.text?.trim() ? `%${f.text.trim().toLowerCase()}%` : null,
    f.actor?.trim() ? f.actor.trim().toLowerCase() : null,
    f.entityType?.trim() || null,
    f.entityId?.trim() || null,
    f.action?.trim() || null,
    ["SUCCESS", "DENIED", "FAILED"].includes(f.result ?? "") ? f.result : null,
    isoDay(f.from),
    isoDay(f.to),
    PLANT_TIME_ZONE,
  ];
  // Day boundaries in the plant's time zone (see docs/DECISIONS.md ADR-005).
  const where = `($1::text IS NULL OR lower(concat_ws(' ', action, entity_type, entity_id, actor_username, reason, before::text, after::text, metadata::text)) LIKE $1)
    AND ($2::text IS NULL OR lower(actor_username) = $2)
    AND ($3::text IS NULL OR entity_type = $3)
    AND ($4::text IS NULL OR entity_id = $4)
    AND ($5::text IS NULL OR action = $5)
    AND ($6::text IS NULL OR result = $6)
    AND ($7::date IS NULL OR occurred_at >= ($7::date::timestamp AT TIME ZONE $9))
    AND ($8::date IS NULL OR occurred_at < (($8::date + 1)::timestamp AT TIME ZONE $9))`;
  const [rows, [{ n }]] = await Promise.all([
    q<AuditRow>(
      `SELECT event_id, chain_seq::text, occurred_at, actor_type, actor_user_id, actor_username, application, entity_type,
              entity_id, action, result, reason, before, after, metadata, request_id, ip
         FROM audit_event WHERE ${where} ORDER BY chain_seq DESC LIMIT ${AUDIT_PAGE_SIZE} OFFSET ${(page - 1) * AUDIT_PAGE_SIZE}`,
      params,
    ),
    q<{ n: number }>(`SELECT count(*)::int AS n FROM audit_event WHERE ${where}`, params),
  ]);
  return { rows, total: n, page };
}

export async function auditActions(actor: Actor): Promise<{ entity_types: string[]; actions: string[] }> {
  authorize(actor, P.auditRead);
  const [r] = await q<{ entity_types: string[]; actions: string[] }>(
    `SELECT COALESCE(array_agg(DISTINCT entity_type), '{}') AS entity_types, COALESCE(array_agg(DISTINCT action), '{}') AS actions FROM audit_event`,
  );
  return r;
}

export type ChainCheck = { intact: boolean; brokenAt: string | null; events: number; checkedAt: Date };

/** Recomputes every hash. The check itself is audited (who verified and what came out). */
export async function verifyAuditChain(actor: Actor): Promise<ChainCheck> {
  authorize(actor, P.auditVerify);
  return tx(async (db) => {
    const [r] = await q<{ broken: string | null; n: number }>(
      "SELECT audit_verify_chain()::text AS broken, (SELECT count(*)::int FROM audit_event) AS n",
      [],
      db,
    );
    await recordAudit(db, {
      actorType: "USER",
      actorUserId: actor.userId,
      actorUsername: actor.username,
      requestId: actor.requestId,
      sessionId: actor.sessionId,
      ip: actor.ip,
      userAgent: actor.userAgent,
      entityType: "audit",
      action: "AUDIT_CHAIN_VERIFIED",
      result: "SUCCESS",
      metadata: { intact: r.broken === null, brokenAt: r.broken, events: r.n },
    });
    return { intact: r.broken === null, brokenAt: r.broken, events: r.n, checkedAt: new Date() };
  });
}
