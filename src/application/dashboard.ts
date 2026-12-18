/**
 * Administrative dashboard: only measured facts. Health comes from a real request to each
 * application's registered health URL; anything not measurable is shown as "not configured".
 */
import { P } from "@/domain/permissions";
import { q } from "@/infrastructure/db";
import { checkHealth, listApplications, type Application, type Health } from "./applications";
import type { AuditRow } from "./audit";
import { authorize, type Actor } from "./identity";

export type IdentitySummary = {
  active: number;
  suspended: number;
  disabled: number;
  mustChangePassword: number;
  withoutRole: number;
  withoutApps: number;
  rolesWithoutPermissions: number;
  openSessions: number;
  failedLogins24h: number;
  blockedLogins24h: number;
};

export async function ecosystemHealth(actor: Actor): Promise<{ app: Application; health: Health }[]> {
  authorize(actor, P.applicationsRead);
  const apps = (await listApplications()).filter((a) => a.status === "ACTIVE");
  return Promise.all(apps.map(async (app) => ({ app, health: await checkHealth(app) })));
}

export async function identitySummary(actor: Actor): Promise<IdentitySummary> {
  authorize(actor, P.usersRead);
  const [r] = await q<IdentitySummary>(
    `SELECT
       count(*) FILTER (WHERE status = 'ACTIVE')::int AS "active",
       count(*) FILTER (WHERE status = 'SUSPENDED')::int AS "suspended",
       count(*) FILTER (WHERE status = 'DISABLED')::int AS "disabled",
       count(*) FILTER (WHERE status = 'ACTIVE' AND must_change_password AND NOT is_service_account)::int AS "mustChangePassword",
       count(*) FILTER (WHERE status = 'ACTIVE' AND NOT EXISTS (SELECT 1 FROM user_role ur WHERE ur.user_id = u.id))::int AS "withoutRole",
       count(*) FILTER (WHERE status = 'ACTIVE' AND NOT EXISTS (SELECT 1 FROM user_application ua WHERE ua.user_id = u.id)
                          AND NOT EXISTS (SELECT 1 FROM user_role ur JOIN role r ON r.id = ur.role_id WHERE ur.user_id = u.id AND r.is_system))::int AS "withoutApps",
       (SELECT count(*)::int FROM role r WHERE r.status = 'ACTIVE' AND NOT r.is_system
          AND NOT EXISTS (SELECT 1 FROM role_permission rp WHERE rp.role_id = r.id)) AS "rolesWithoutPermissions",
       (SELECT count(*)::int FROM user_session s WHERE s.revoked_at IS NULL AND s.expires_at > now()) AS "openSessions",
       (SELECT count(*)::int FROM audit_event e WHERE e.entity_type = 'auth' AND e.action = 'LOGIN_FAILED' AND e.occurred_at > now() - interval '24 hours') AS "failedLogins24h",
       (SELECT count(*)::int FROM audit_event e WHERE e.entity_type = 'auth' AND e.action = 'LOGIN_BLOCKED' AND e.occurred_at > now() - interval '24 hours') AS "blockedLogins24h"
     FROM app_user u`,
  );
  return r;
}

/** Administrative changes only (sign-ins are security events, listed apart). */
export async function recentChanges(actor: Actor, limit = 8): Promise<AuditRow[]> {
  authorize(actor, P.auditRead);
  return q<AuditRow>(
    `SELECT event_id, chain_seq::text, occurred_at, actor_type, actor_user_id, actor_username, application, entity_type, entity_id,
            action, result, reason, before, after, metadata, request_id, ip
       FROM audit_event WHERE entity_type <> 'auth' AND action <> 'AUDIT_CHAIN_VERIFIED'
      ORDER BY chain_seq DESC LIMIT $1`,
    [limit],
  );
}
