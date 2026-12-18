import { DomainError, stale } from "@/domain/errors";
import { P } from "@/domain/permissions";
import * as S from "@/domain/schemas";
import { recordAudit } from "@/infrastructure/audit";
import { q, tx } from "@/infrastructure/db";
import { authorize, type Actor } from "./identity";
import { parse } from "./validation";

export type Application = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  base_url: string | null;
  health_url: string | null;
  health_kind: "NONE" | "JSON_STATUS" | "HTTP_REACHABILITY";
  environment: string;
  status: string;
  integration_state: "NOT_INTEGRATED" | "DECLARED" | "READ_ONLY" | "INTEGRATED";
  repository_path: string | null;
  notes: string | null;
  is_self: boolean;
  updated_at: Date;
  row_version: number;
};

export const INTEGRATION_LABELS: Record<Application["integration_state"], string> = {
  NOT_INTEGRATED: "Sin integrar",
  DECLARED: "Permisos declarados (la app aún no consulta a OLYMPUS)",
  READ_ONLY: "Integración de solo lectura",
  INTEGRATED: "Integrada",
};

export async function listApplications(): Promise<Application[]> {
  return q<Application>("SELECT * FROM application ORDER BY is_self DESC, name");
}

export async function getApplication(id: string): Promise<Application | null> {
  const [a] = await q<Application>("SELECT * FROM application WHERE id = $1", [id]);
  return a ?? null;
}

export async function updateApplication(actor: Actor, id: string, input: unknown, rowVersion: unknown): Promise<void> {
  authorize(actor, P.applicationsUpdate);
  const d = parse(S.applicationUpdate, input);
  const version = parse(S.rowVersion, rowVersion);
  await tx(async (db) => {
    const [before] = await q<Application>("SELECT * FROM application WHERE id = $1 FOR UPDATE", [id], db);
    if (!before) throw new DomainError("NOT_FOUND", "La aplicación no existe.");
    if (before.row_version !== version) throw stale();
    if (d.healthKind !== "NONE" && !d.healthUrl) {
      throw new DomainError("INVALID_INPUT", "Indica la URL de salud o elige «Sin monitoreo».", { fields: { healthUrl: "Obligatoria con monitoreo." } });
    }
    const [after] = await q<Application>(
      `UPDATE application SET name=$2, description=$3, base_url=$4, health_url=$5, health_kind=$6, environment=$7, notes=$8,
              updated_at = now(), row_version = row_version + 1 WHERE id = $1 RETURNING *`,
      [id, d.name, d.description, d.baseUrl, d.healthUrl, d.healthKind, d.environment, d.notes],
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
      entityType: "application",
      entityId: id,
      action: "APPLICATION_UPDATED",
      result: "SUCCESS",
      before,
      after,
    });
  });
}

/* ─────────────── health (measured, never simulated) ─────────────── */

export type HealthState = "OPERATIONAL" | "DEGRADED" | "DOWN" | "REACHABLE" | "NOT_CONFIGURED";
export type Health = { state: HealthState; detail: string; latencyMs: number | null; checkedAt: Date };

export const HEALTH_LABELS: Record<HealthState, string> = {
  OPERATIONAL: "Operativo",
  DEGRADED: "Degradado",
  DOWN: "Fuera de servicio",
  REACHABLE: "Responde (sin endpoint de salud)",
  NOT_CONFIGURED: "Sin monitoreo configurado",
};

export async function checkHealth(app: Pick<Application, "health_url" | "health_kind">, timeoutMs = 4000): Promise<Health> {
  const checkedAt = new Date();
  if (app.health_kind === "NONE" || !app.health_url) {
    return { state: "NOT_CONFIGURED", detail: "No hay URL de salud registrada.", latencyMs: null, checkedAt };
  }
  const t0 = performance.now();
  try {
    const res = await fetch(app.health_url, { cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(timeoutMs) });
    const latencyMs = Math.round(performance.now() - t0);
    if (app.health_kind === "HTTP_REACHABILITY") {
      return res.status < 500
        ? { state: "REACHABLE", detail: `HTTP ${res.status}`, latencyMs, checkedAt }
        : { state: "DOWN", detail: `HTTP ${res.status}`, latencyMs, checkedAt };
    }
    type HealthBody = { status?: unknown; db?: unknown };
    const body = (await res.json().catch(() => null)) as HealthBody | null;
    const status = typeof body?.status === "string" ? body.status : null;
    if (res.ok && status === "ok") return { state: "OPERATIONAL", detail: `HTTP ${res.status} · status=ok${body?.db ? ` · db=${String(body.db)}` : ""}`, latencyMs, checkedAt };
    if (status === "degraded" || res.status === 503) return { state: "DEGRADED", detail: `HTTP ${res.status} · status=${status ?? "?"}`, latencyMs, checkedAt };
    return { state: "DOWN", detail: `HTTP ${res.status} · respuesta inesperada`, latencyMs, checkedAt };
  } catch (e) {
    const name = (e as Error).name;
    return { state: "DOWN", detail: name === "TimeoutError" ? `Sin respuesta en ${timeoutMs / 1000} s` : "No se pudo conectar", latencyMs: null, checkedAt };
  }
}
