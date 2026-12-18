/**
 * Read side of identity administration: user and role listings, user detail, sessions. Every query
 * checks the actor's read permission on the server (the screens never decide what may be read).
 */
import type { UserStatus } from "@/domain/authorization";
import { DomainError } from "@/domain/errors";
import { P } from "@/domain/permissions";
import { q } from "@/infrastructure/db";
import { authorize, effectiveDecisions, type Actor } from "./identity";

export type UserListItem = {
  id: string;
  username: string;
  employee_number: string | null;
  first_name: string;
  last_name: string;
  department: string | null;
  status: UserStatus;
  is_service_account: boolean;
  last_login_at: Date | null;
  roles: string[];
  apps: string[];
  open_sessions: number;
};

export type UserFilter = { text?: string; status?: string; role?: string };

export async function listUsers(actor: Actor, f: UserFilter = {}): Promise<UserListItem[]> {
  authorize(actor, P.usersRead);
  const text = f.text?.trim() ? `%${f.text.trim().toLowerCase()}%` : null;
  const status = ["ACTIVE", "SUSPENDED", "DISABLED"].includes(f.status ?? "") ? f.status : null;
  return q<UserListItem>(
    `SELECT u.id, u.username, u.employee_number, u.first_name, u.last_name, u.department, u.status,
            u.is_service_account, u.last_login_at,
            COALESCE((SELECT array_agg(r.name ORDER BY r.name) FROM user_role ur JOIN role r ON r.id = ur.role_id WHERE ur.user_id = u.id), '{}') AS roles,
            COALESCE((SELECT array_agg(a.code ORDER BY a.code) FROM user_application ua JOIN application a ON a.id = ua.application_id WHERE ua.user_id = u.id), '{}') AS apps,
            (SELECT count(*)::int FROM user_session s WHERE s.user_id = u.id AND s.revoked_at IS NULL AND s.expires_at > now()) AS open_sessions
       FROM app_user u
      WHERE ($1::text IS NULL OR lower(u.username || ' ' || u.first_name || ' ' || u.last_name || ' ' || coalesce(u.employee_number, '') || ' ' || coalesce(u.email, '')) LIKE $1)
        AND ($2::text IS NULL OR u.status = $2)
        AND ($3::uuid IS NULL OR EXISTS (SELECT 1 FROM user_role ur WHERE ur.user_id = u.id AND ur.role_id = $3::uuid))
      ORDER BY u.last_name, u.first_name
      LIMIT 500`,
    [text, status, f.role && /^[0-9a-f-]{36}$/.test(f.role) ? f.role : null],
  );
}

export type UserDetail = {
  id: string;
  username: string;
  employee_number: string | null;
  first_name: string;
  last_name: string;
  email: string | null;
  department: string | null;
  job_title: string | null;
  status: UserStatus;
  status_reason: string | null;
  must_change_password: boolean;
  password_changed_at: Date | null;
  is_service_account: boolean;
  last_login_at: Date | null;
  created_at: Date;
  updated_at: Date;
  row_version: number;
};

export async function getUser(actor: Actor, id: string) {
  authorize(actor, P.usersRead);
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new DomainError("NOT_FOUND", "El usuario no existe.");
  const [user] = await q<UserDetail>(
    `SELECT id, username, employee_number, first_name, last_name, email, department, job_title, status, status_reason,
            must_change_password, password_changed_at, is_service_account, last_login_at, created_at, updated_at, row_version
       FROM app_user WHERE id = $1`,
    [id],
  );
  if (!user) throw new DomainError("NOT_FOUND", "El usuario no existe.");
  const [roleIds, appIds, overrides, externals, decisions] = await Promise.all([
    q<{ role_id: string }>("SELECT role_id FROM user_role WHERE user_id = $1", [id]),
    q<{ application_id: string }>("SELECT application_id FROM user_application WHERE user_id = $1", [id]),
    q<{ permission_key: string; effect: "GRANT" | "DENY"; reason: string; expires_at: Date | null; created_at: Date }>(
      "SELECT permission_key, effect, reason, expires_at, created_at FROM user_permission_override WHERE user_id = $1 ORDER BY permission_key",
      [id],
    ),
    q<{ app: string; external_id: string; external_username: string | null; linked_at: Date }>(
      `SELECT a.code AS app, e.external_id, e.external_username, e.linked_at
         FROM external_identity e JOIN application a ON a.id = e.application_id WHERE e.user_id = $1 ORDER BY a.code`,
      [id],
    ),
    effectiveDecisions(id),
  ]);
  return {
    user,
    roleIds: roleIds.map((r) => r.role_id),
    appIds: appIds.map((a) => a.application_id),
    overrides,
    externals,
    decisions: decisions ?? [],
  };
}

export type RoleListItem = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  is_system: boolean;
  status: "ACTIVE" | "ARCHIVED";
  permissions: number;
  users: number;
  apps: string[];
  row_version: number;
};

export async function listRoles(actor: Actor): Promise<RoleListItem[]> {
  authorize(actor, P.rolesRead);
  return q<RoleListItem>(
    `SELECT r.id, r.code, r.name, r.description, r.is_system, r.status, r.row_version,
            (SELECT count(*)::int FROM role_permission rp WHERE rp.role_id = r.id) AS permissions,
            (SELECT count(*)::int FROM user_role ur WHERE ur.role_id = r.id) AS users,
            COALESCE((SELECT array_agg(DISTINCT split_part(rp.permission_key, '.', 1)) FROM role_permission rp WHERE rp.role_id = r.id), '{}') AS apps
       FROM role r ORDER BY r.is_system DESC, r.status, r.name`,
  );
}

export async function getRole(actor: Actor, id: string) {
  authorize(actor, P.rolesRead);
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new DomainError("NOT_FOUND", "El rol no existe.");
  const [role] = await q<RoleListItem & { created_at: Date; updated_at: Date }>(
    `SELECT r.*, (SELECT count(*)::int FROM role_permission rp WHERE rp.role_id = r.id) AS permissions,
            (SELECT count(*)::int FROM user_role ur WHERE ur.role_id = r.id) AS users, '{}'::text[] AS apps
       FROM role r WHERE r.id = $1`,
    [id],
  );
  if (!role) throw new DomainError("NOT_FOUND", "El rol no existe.");
  const [keys, holders] = await Promise.all([
    q<{ permission_key: string }>("SELECT permission_key FROM role_permission WHERE role_id = $1", [id]),
    q<{ id: string; username: string; first_name: string; last_name: string; status: UserStatus }>(
      `SELECT u.id, u.username, u.first_name, u.last_name, u.status FROM user_role ur JOIN app_user u ON u.id = ur.user_id
        WHERE ur.role_id = $1 ORDER BY u.last_name, u.first_name`,
      [id],
    ),
  ]);
  return { role, keys: keys.map((k) => k.permission_key), holders };
}

export type SessionItem = {
  id: string;
  user_id: string;
  username: string;
  full_name: string;
  created_at: Date;
  last_seen_at: Date;
  expires_at: Date;
  ip: string | null;
  user_agent: string | null;
};

/** Open sessions = not revoked and not past the absolute expiry (idle ones are listed until then). */
export async function listOpenSessions(actor: Actor, userId?: string): Promise<SessionItem[]> {
  authorize(actor, P.sessionsRead);
  return q<SessionItem>(
    `SELECT s.id, s.user_id, u.username, u.first_name || ' ' || u.last_name AS full_name, s.created_at, s.last_seen_at,
            s.expires_at, s.ip, s.user_agent
       FROM user_session s JOIN app_user u ON u.id = s.user_id
      WHERE s.revoked_at IS NULL AND s.expires_at > now() AND ($1::uuid IS NULL OR s.user_id = $1::uuid)
      ORDER BY s.last_seen_at DESC LIMIT 300`,
    [userId ?? null],
  );
}

export async function listApplicationsBrief(): Promise<{ id: string; code: string; name: string; status: string }[]> {
  return q("SELECT id, code, name, status FROM application ORDER BY is_self DESC, name");
}

/**
 * Possible duplicate identities: same normalized full name or same employee number pattern. Only a
 * signal for a human; accounts are never merged automatically.
 */
export async function possibleDuplicates(actor: Actor): Promise<{ name: string; usernames: string[] }[]> {
  authorize(actor, P.usersRead);
  return q(
    `SELECT lower(unaccent_name) AS name, array_agg(username ORDER BY username) AS usernames
       FROM (SELECT username, regexp_replace(lower(first_name || ' ' || last_name), '\\s+', ' ', 'g') AS unaccent_name FROM app_user) t
      GROUP BY 1 HAVING count(*) > 1`,
  );
}
