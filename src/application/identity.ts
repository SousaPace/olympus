/**
 * Loads what authorization needs (catalog, subject) and defines the Actor every command receives.
 * Permissions are resolved from the database on every request: a change of role, access or status
 * applies to OLYMPUS immediately (no cached grants).
 */
import { allowedKeys, isSuperadmin, resolve, type Decision, type Override, type PermissionDef, type RoleGrant, type Subject, type UserStatus } from "@/domain/authorization";
import { DomainError } from "@/domain/errors";
import type { Db } from "@/infrastructure/db";
import { q } from "@/infrastructure/db";

export type Actor = {
  userId: string;
  username: string;
  sessionId: string | null;
  requestId: string;
  ip: string | null;
  userAgent: string | null;
  permissions: ReadonlySet<string>;
  superadmin: boolean;
};

export async function loadCatalog(db?: Db): Promise<PermissionDef[]> {
  const rows = await q<{
    key: string;
    app: string;
    module: string;
    action: string;
    label: string;
    risk: PermissionDef["risk"];
    enforced: boolean;
    active: boolean;
  }>(
    `SELECT p.key, a.code AS app, p.module, p.action, p.label, p.risk, p.enforced, p.active
       FROM permission p JOIN application a ON a.id = p.application_id
      ORDER BY (a.code <> 'olympus'), a.code, p.module, p.key`,
    [],
    db,
  );
  return rows.map((r) => ({
    key: r.key,
    applicationCode: r.app,
    module: r.module,
    action: r.action,
    label: r.label,
    risk: r.risk,
    enforced: r.enforced,
    active: r.active,
  }));
}

export async function loadRoleGrants(roleIds: string[] | null, db?: Db): Promise<RoleGrant[]> {
  const rows = await q<{ id: string; code: string; name: string; is_system: boolean; status: RoleGrant["status"]; keys: string[] }>(
    `SELECT r.id, r.code, r.name, r.is_system, r.status,
            COALESCE(array_agg(rp.permission_key ORDER BY rp.permission_key) FILTER (WHERE rp.permission_key IS NOT NULL), '{}') AS keys
       FROM role r LEFT JOIN role_permission rp ON rp.role_id = r.id
      WHERE $1::uuid[] IS NULL OR r.id = ANY($1::uuid[])
      GROUP BY r.id ORDER BY r.is_system DESC, r.name`,
    [roleIds],
    db,
  );
  return rows.map((r) => ({ roleId: r.id, code: r.code, name: r.name, isSystem: r.is_system, status: r.status, permissionKeys: r.keys }));
}

export async function loadSubject(userId: string, db?: Db): Promise<Subject | null> {
  const [user] = await q<{ status: UserStatus; apps: string[]; role_ids: string[] }>(
    `SELECT u.status,
            COALESCE((SELECT array_agg(a.code) FROM user_application ua JOIN application a ON a.id = ua.application_id
                       WHERE ua.user_id = u.id AND a.status = 'ACTIVE'), '{}') AS apps,
            COALESCE((SELECT array_agg(ur.role_id) FROM user_role ur WHERE ur.user_id = u.id), '{}') AS role_ids
       FROM app_user u WHERE u.id = $1`,
    [userId],
    db,
  );
  if (!user) return null;
  const roles = user.role_ids.length ? await loadRoleGrants(user.role_ids, db) : [];
  const overrides = await q<{ permission_key: string; effect: Override["effect"]; reason: string; expires_at: Date | null }>(
    "SELECT permission_key, effect, reason, expires_at FROM user_permission_override WHERE user_id = $1",
    [userId],
    db,
  );
  return {
    status: user.status,
    appCodes: new Set(user.apps),
    roles,
    overrides: overrides.map((o) => ({ permissionKey: o.permission_key, effect: o.effect, reason: o.reason, expiresAt: o.expires_at })),
  };
}

export async function effectiveDecisions(userId: string, db?: Db): Promise<Decision[] | null> {
  const [subject, catalog] = await Promise.all([loadSubject(userId, db), loadCatalog(db)]);
  return subject ? resolve(subject, catalog, new Date()) : null;
}

export async function authorityOf(userId: string, db?: Db): Promise<{ permissions: Set<string>; superadmin: boolean }> {
  const [subject, catalog] = await Promise.all([loadSubject(userId, db), loadCatalog(db)]);
  if (!subject) return { permissions: new Set(), superadmin: false };
  return { permissions: allowedKeys(subject, catalog, new Date()), superadmin: subject.status === "ACTIVE" && isSuperadmin(subject) };
}

/** Server-side check for every command. Hiding a button is never the protection. */
export function authorize(actor: Actor, key: string): void {
  if (!actor.permissions.has(key)) {
    throw new DomainError("FORBIDDEN", `No tienes el permiso ${key}.`, { permission: key });
  }
}

/** Count of ACTIVE users holding the SUPERADMIN system role (optionally excluding changes). */
export async function activeSuperadmins(db: Db, opts: { excludeUser?: string } = {}): Promise<number> {
  const [r] = await q<{ n: number }>(
    `SELECT count(DISTINCT u.id)::int AS n FROM app_user u
       JOIN user_role ur ON ur.user_id = u.id JOIN role r ON r.id = ur.role_id
      WHERE r.is_system AND r.code = 'SUPERADMIN' AND r.status = 'ACTIVE' AND u.status = 'ACTIVE'
        AND ($1::uuid IS NULL OR u.id <> $1::uuid)`,
    [opts.excludeUser ?? null],
    db,
  );
  return r.n;
}
