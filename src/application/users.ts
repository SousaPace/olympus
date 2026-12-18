/**
 * User administration commands. Each one: authorize on the server → validate → one transaction with
 * the change AND its audit event → optimistic concurrency (row_version) on edits.
 */
import { z } from "zod";
import { assertCanAssignRole, assertCanGrant, assertKeepsASuperadmin, assertNotSelf, type UserStatus } from "@/domain/authorization";
import { DomainError, stale } from "@/domain/errors";
import { P, SUPERADMIN_ROLE } from "@/domain/permissions";
import * as S from "@/domain/schemas";
import { recordAudit } from "@/infrastructure/audit";
import { q, tx, type Db } from "@/infrastructure/db";
import { hashPassword, verifyPassword } from "@/infrastructure/password";
import { revokeSessionsOf } from "@/infrastructure/sessions";
import { activeSuperadmins, authorize, loadRoleGrants, type Actor } from "./identity";
import { parse } from "./validation";

const auditBase = (a: Actor) => ({
  actorType: "USER" as const,
  actorUserId: a.userId,
  actorUsername: a.username,
  requestId: a.requestId,
  sessionId: a.sessionId,
  ip: a.ip,
  userAgent: a.userAgent,
});

type UserSnapshot = {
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
  is_service_account: boolean;
  row_version: number;
};

const SNAPSHOT_COLS =
  "id, username, employee_number, first_name, last_name, email, department, job_title, status, status_reason, must_change_password, is_service_account, row_version";

async function lockUser(db: Db, id: string): Promise<UserSnapshot> {
  const [u] = await q<UserSnapshot>(`SELECT ${SNAPSHOT_COLS} FROM app_user WHERE id = $1 FOR UPDATE`, [id], db);
  if (!u) throw new DomainError("NOT_FOUND", "El usuario no existe.");
  return u;
}

/** Serializes every change that could remove the last active SUPERADMIN. */
const lockSuperadminSet = (db: Db) => db.query("SELECT pg_advisory_xact_lock(hashtext('olympus.superadmin-set'))");

async function holdsSuperadmin(db: Db, userId: string): Promise<boolean> {
  const r = await q(
    `SELECT 1 FROM user_role ur JOIN role r ON r.id = ur.role_id
      WHERE ur.user_id = $1 AND r.is_system AND r.code = 'SUPERADMIN'`,
    [userId],
    db,
  );
  return r.length > 0;
}

function uniqueViolation(e: unknown): string | null {
  const err = e as { code?: string; constraint?: string };
  return err?.code === "23505" ? (err.constraint ?? "unique") : null;
}

export async function createUser(actor: Actor, input: unknown): Promise<{ id: string }> {
  authorize(actor, P.usersCreate);
  const d = parse(S.createUser, input);
  const hash = await hashPassword(d.password);
  try {
    return await tx(async (db) => {
      const [row] = await q<UserSnapshot>(
        `INSERT INTO app_user (username, employee_number, first_name, last_name, email, department, job_title,
                               password_hash, must_change_password)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,true) RETURNING ${SNAPSHOT_COLS}`,
        [d.username, d.employeeNumber, d.firstName, d.lastName, d.email, d.department, d.jobTitle, hash],
        db,
      );
      await recordAudit(db, { ...auditBase(actor), entityType: "user", entityId: row.id, action: "USER_CREATED", result: "SUCCESS", after: row });
      return { id: row.id };
    });
  } catch (e) {
    const c = uniqueViolation(e);
    if (c === "app_user_username_key") throw new DomainError("CONFLICT", `El usuario «${d.username}» ya existe.`);
    if (c === "app_user_employee_number_key") throw new DomainError("CONFLICT", "Ese número de empleado ya está asignado a otra cuenta.");
    if (c === "app_user_email_unique") throw new DomainError("CONFLICT", "Ese correo ya está registrado en otra cuenta.");
    throw e;
  }
}

export async function updateProfile(actor: Actor, userId: string, input: unknown, rowVersion: unknown): Promise<void> {
  authorize(actor, P.usersUpdate);
  const d = parse(S.userProfile, input);
  const version = parse(S.rowVersion, rowVersion);
  try {
    await tx(async (db) => {
      const before = await lockUser(db, userId);
      if (before.row_version !== version) throw stale();
      const [after] = await q<UserSnapshot>(
        `UPDATE app_user SET employee_number=$2, first_name=$3, last_name=$4, email=$5, department=$6, job_title=$7,
                updated_at = now(), row_version = row_version + 1
          WHERE id = $1 RETURNING ${SNAPSHOT_COLS}`,
        [userId, d.employeeNumber, d.firstName, d.lastName, d.email, d.department, d.jobTitle],
        db,
      );
      await recordAudit(db, { ...auditBase(actor), entityType: "user", entityId: userId, action: "USER_UPDATED", result: "SUCCESS", before, after });
    });
  } catch (e) {
    const c = uniqueViolation(e);
    if (c === "app_user_employee_number_key") throw new DomainError("CONFLICT", "Ese número de empleado ya está asignado a otra cuenta.");
    if (c === "app_user_email_unique") throw new DomainError("CONFLICT", "Ese correo ya está registrado en otra cuenta.");
    throw e;
  }
}

const statusInput = z.object({ status: z.enum(["ACTIVE", "SUSPENDED", "DISABLED"]), reason: S.reason });

/** Leaving ACTIVE revokes every open session at once (the account cannot keep working). */
export async function setStatus(actor: Actor, userId: string, input: unknown, rowVersion: unknown): Promise<void> {
  authorize(actor, P.usersDisable);
  const d = parse(statusInput, input);
  const version = parse(S.rowVersion, rowVersion);
  await tx(async (db) => {
    await lockSuperadminSet(db);
    const before = await lockUser(db, userId);
    if (before.row_version !== version) throw stale();
    assertNotSelf(actor, userId, "cambiar el estado");
    if (before.status === d.status) throw new DomainError("CONFLICT", "La cuenta ya está en ese estado.");
    if (d.status !== "ACTIVE" && (await holdsSuperadmin(db, userId))) {
      assertKeepsASuperadmin(await activeSuperadmins(db, { excludeUser: userId }));
    }
    if (d.status === "ACTIVE" && (await holdsSuperadmin(db, userId)) && !actor.superadmin) {
      throw new DomainError("FORBIDDEN", "Solo un Superadministrador puede reactivar a un Superadministrador.");
    }
    const [after] = await q<UserSnapshot>(
      `UPDATE app_user SET status = $2, status_reason = $3, updated_at = now(), row_version = row_version + 1
        WHERE id = $1 RETURNING ${SNAPSHOT_COLS}`,
      [userId, d.status, d.reason],
      db,
    );
    const revoked = d.status === "ACTIVE" ? 0 : await revokeSessionsOf(db, userId, `Cuenta ${d.status}`, actor.userId);
    await recordAudit(db, {
      ...auditBase(actor),
      entityType: "user",
      entityId: userId,
      action: "USER_STATUS_CHANGED",
      result: "SUCCESS",
      reason: d.reason,
      before,
      after,
      metadata: { sessionsRevoked: revoked },
    });
  });
}

const resetInput = z.object({ password: S.password, reason: S.reason });

/**
 * The administrator types a TEMPORARY password and hands it over; the person must change it at the
 * next sign-in. Nobody (not even a superadmin) can ever read a stored password.
 */
export async function resetPassword(actor: Actor, userId: string, input: unknown): Promise<void> {
  authorize(actor, P.usersResetPassword);
  const d = parse(resetInput, input);
  const hash = await hashPassword(d.password);
  await tx(async (db) => {
    const user = await lockUser(db, userId);
    assertNotSelf(actor, userId, "restablecer la contraseña (usa «Cambiar mi contraseña»)");
    if (user.is_service_account) throw new DomainError("CONFLICT", "Las cuentas de servicio no inician sesión con contraseña.");
    if ((await holdsSuperadmin(db, userId)) && !actor.superadmin) {
      throw new DomainError("FORBIDDEN", "Solo un Superadministrador puede restablecer la contraseña de otro Superadministrador.");
    }
    await q(
      `UPDATE app_user SET password_hash = $2, must_change_password = true, password_changed_at = now(),
              updated_at = now(), row_version = row_version + 1 WHERE id = $1`,
      [userId, hash],
      db,
    );
    const revoked = await revokeSessionsOf(db, userId, "Contraseña restablecida", actor.userId);
    await recordAudit(db, {
      ...auditBase(actor),
      entityType: "user",
      entityId: userId,
      action: "USER_PASSWORD_RESET",
      result: "SUCCESS",
      reason: d.reason,
      metadata: { mustChangePassword: true, sessionsRevoked: revoked },
    });
  });
}

const ownPasswordInput = z
  .object({ currentPassword: z.string().min(1, "Escribe tu contraseña actual."), newPassword: S.password, confirm: z.string() })
  .refine((v) => v.newPassword === v.confirm, { message: "La confirmación no coincide.", path: ["confirm"] })
  .refine((v) => v.newPassword !== v.currentPassword, { message: "La nueva contraseña debe ser distinta.", path: ["newPassword"] });

/** Ends every other session of the user; the current one continues. */
export async function changeOwnPassword(actor: Actor, input: unknown): Promise<void> {
  const d = parse(ownPasswordInput, input);
  const [row] = await q<{ password_hash: string | null }>("SELECT password_hash FROM app_user WHERE id = $1", [actor.userId]);
  if (!row?.password_hash || !(await verifyPassword(d.currentPassword, row.password_hash))) {
    throw new DomainError("INVALID_INPUT", "La contraseña actual no es correcta.", { fields: { currentPassword: "La contraseña actual no es correcta." } });
  }
  const hash = await hashPassword(d.newPassword);
  await tx(async (db) => {
    await q(
      `UPDATE app_user SET password_hash = $2, must_change_password = false, password_changed_at = now(),
              updated_at = now(), row_version = row_version + 1 WHERE id = $1`,
      [actor.userId, hash],
      db,
    );
    await q(
      `UPDATE user_session SET revoked_at = now(), revoked_reason = 'Cambio de contraseña', revoked_by = $1
        WHERE user_id = $1 AND revoked_at IS NULL AND id IS DISTINCT FROM $2`,
      [actor.userId, actor.sessionId],
      db,
    );
    await recordAudit(db, { ...auditBase(actor), entityType: "user", entityId: actor.userId, action: "USER_PASSWORD_CHANGED", result: "SUCCESS" });
  });
}

const idList = z.array(z.uuid()).max(200);

/** Replaces the user's role set. Every role added or removed must be within the actor's authority. */
export async function setRoles(actor: Actor, userId: string, roleIdsInput: unknown, reasonInput: unknown): Promise<void> {
  authorize(actor, P.usersAssignRoles);
  const roleIds = [...new Set(parse(idList, roleIdsInput))];
  const reason = parse(S.reason, reasonInput);
  await tx(async (db) => {
    await lockSuperadminSet(db);
    await lockUser(db, userId);
    assertNotSelf(actor, userId, "cambiar los roles");
    const current = (await q<{ role_id: string }>("SELECT role_id FROM user_role WHERE user_id = $1", [userId], db)).map((r) => r.role_id);
    const added = roleIds.filter((id) => !current.includes(id));
    const removed = current.filter((id) => !roleIds.includes(id));
    if (!added.length && !removed.length) throw new DomainError("CONFLICT", "No hay cambios de roles.");
    const touched = await loadRoleGrants([...added, ...removed], db);
    if (touched.length !== added.length + removed.length) throw new DomainError("NOT_FOUND", "Uno de los roles no existe.");
    for (const role of touched) {
      const adding = added.includes(role.roleId);
      // Removing needs the same authority as adding: nobody strips access they could not grant.
      assertCanAssignRole(actor, adding ? role : { ...role, status: "ACTIVE" });
    }
    const removesSuperadmin = touched.some((r) => removed.includes(r.roleId) && r.isSystem && r.code === SUPERADMIN_ROLE);
    for (const id of removed) await q("DELETE FROM user_role WHERE user_id = $1 AND role_id = $2", [userId, id], db);
    for (const id of added) await q("INSERT INTO user_role (user_id, role_id, assigned_by) VALUES ($1,$2,$3)", [userId, id, actor.userId], db);
    if (removesSuperadmin) assertKeepsASuperadmin(await activeSuperadmins(db));
    await q("UPDATE app_user SET updated_at = now(), row_version = row_version + 1 WHERE id = $1", [userId], db);
    const name = (id: string) => touched.find((r) => r.roleId === id)?.code;
    await recordAudit(db, {
      ...auditBase(actor),
      entityType: "user",
      entityId: userId,
      action: "USER_ROLES_CHANGED",
      result: "SUCCESS",
      reason,
      before: { roles: current.map((id) => name(id) ?? id) },
      after: { roles: roleIds.map((id) => name(id) ?? id) },
      metadata: { added: added.map(name), removed: removed.map(name) },
    });
  });
}

/** Replaces the set of applications the user may use. */
export async function setApplications(actor: Actor, userId: string, appIdsInput: unknown, reasonInput: unknown): Promise<void> {
  authorize(actor, P.usersGrantApps);
  const appIds = [...new Set(parse(idList, appIdsInput))];
  const reason = parse(S.reason, reasonInput);
  await tx(async (db) => {
    await lockUser(db, userId);
    assertNotSelf(actor, userId, "cambiar las aplicaciones autorizadas");
    const apps = await q<{ id: string; code: string }>("SELECT id, code FROM application", [], db);
    const code = (id: string) => apps.find((a) => a.id === id)?.code;
    if (appIds.some((id) => !code(id))) throw new DomainError("NOT_FOUND", "Una de las aplicaciones no existe.");
    const current = (await q<{ application_id: string }>("SELECT application_id FROM user_application WHERE user_id = $1", [userId], db)).map((r) => r.application_id);
    const added = appIds.filter((id) => !current.includes(id));
    const removed = current.filter((id) => !appIds.includes(id));
    if (!added.length && !removed.length) throw new DomainError("CONFLICT", "No hay cambios de aplicaciones.");
    // Granting access to an app requires the actor to be able to use that app.
    if (!actor.superadmin) {
      const own = (await q<{ application_id: string }>("SELECT application_id FROM user_application WHERE user_id = $1", [actor.userId], db)).map((r) => r.application_id);
      const outside = [...added, ...removed].filter((id) => !own.includes(id));
      if (outside.length) {
        throw new DomainError("FORBIDDEN", `No puedes administrar el acceso a aplicaciones que tú no tienes: ${outside.map(code).join(", ")}.`);
      }
    }
    for (const id of removed) await q("DELETE FROM user_application WHERE user_id = $1 AND application_id = $2", [userId, id], db);
    for (const id of added) await q("INSERT INTO user_application (user_id, application_id, granted_by) VALUES ($1,$2,$3)", [userId, id, actor.userId], db);
    await q("UPDATE app_user SET updated_at = now(), row_version = row_version + 1 WHERE id = $1", [userId], db);
    await recordAudit(db, {
      ...auditBase(actor),
      entityType: "user",
      entityId: userId,
      action: "USER_APPLICATIONS_CHANGED",
      result: "SUCCESS",
      reason,
      before: { applications: current.map(code) },
      after: { applications: appIds.map(code) },
    });
  });
}

const overrideInput = z.object({
  permissionKey: z.string().min(3).max(120),
  effect: z.enum(["GRANT", "DENY"]),
  reason: S.reason,
  expiresAt: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : new Date(v)))
    .refine((v) => v === null || (!Number.isNaN(v.getTime()) && v > new Date()), "La fecha de vencimiento debe ser futura.")
    .nullable()
    .optional()
    .transform((v) => v ?? null),
});

export async function setOverride(actor: Actor, userId: string, input: unknown): Promise<void> {
  authorize(actor, P.usersOverride);
  const d = parse(overrideInput, input);
  await tx(async (db) => {
    await lockUser(db, userId);
    assertNotSelf(actor, userId, "crear excepciones de permisos");
    const [perm] = await q<{ key: string }>("SELECT key FROM permission WHERE key = $1", [d.permissionKey], db);
    if (!perm) throw new DomainError("NOT_FOUND", "El permiso no existe en el catálogo.");
    if (await holdsSuperadmin(db, userId)) {
      throw new DomainError("PROTECTED", "Un Superadministrador tiene todos los permisos por definición; no admite excepciones individuales.");
    }
    assertCanGrant(actor, [d.permissionKey]);
    const [before] = await q("SELECT effect, reason, expires_at FROM user_permission_override WHERE user_id = $1 AND permission_key = $2", [userId, d.permissionKey], db);
    await q(
      `INSERT INTO user_permission_override (user_id, permission_key, effect, reason, expires_at, created_by)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (user_id, permission_key) DO UPDATE SET effect = EXCLUDED.effect, reason = EXCLUDED.reason,
         expires_at = EXCLUDED.expires_at, created_at = now(), created_by = EXCLUDED.created_by`,
      [userId, d.permissionKey, d.effect, d.reason, d.expiresAt, actor.userId],
      db,
    );
    await recordAudit(db, {
      ...auditBase(actor),
      entityType: "user",
      entityId: userId,
      action: "USER_PERMISSION_OVERRIDE_SET",
      result: "SUCCESS",
      reason: d.reason,
      before: before ?? null,
      after: { permission: d.permissionKey, effect: d.effect, expiresAt: d.expiresAt },
    });
  });
}

export async function removeOverride(actor: Actor, userId: string, permissionKey: string, reasonInput: unknown): Promise<void> {
  authorize(actor, P.usersOverride);
  const reason = parse(S.reason, reasonInput);
  await tx(async (db) => {
    await lockUser(db, userId);
    assertNotSelf(actor, userId, "quitar excepciones de permisos");
    assertCanGrant(actor, [permissionKey]);
    const [before] = await q("DELETE FROM user_permission_override WHERE user_id = $1 AND permission_key = $2 RETURNING permission_key, effect, reason, expires_at", [userId, permissionKey], db);
    if (!before) throw new DomainError("NOT_FOUND", "La excepción ya no existe.");
    await recordAudit(db, { ...auditBase(actor), entityType: "user", entityId: userId, action: "USER_PERMISSION_OVERRIDE_REMOVED", result: "SUCCESS", reason, before });
  });
}

export async function revokeSession(actor: Actor, sessionId: string, reasonInput: unknown): Promise<void> {
  authorize(actor, P.sessionsRevoke);
  const reason = parse(S.reason, reasonInput);
  await tx(async (db) => {
    const [s] = await q<{ user_id: string }>(
      `UPDATE user_session SET revoked_at = now(), revoked_reason = $2, revoked_by = $3
        WHERE id = $1 AND revoked_at IS NULL RETURNING user_id`,
      [sessionId, reason, actor.userId],
      db,
    );
    if (!s) throw new DomainError("NOT_FOUND", "La sesión ya estaba cerrada.");
    if (s.user_id !== actor.userId && (await holdsSuperadmin(db, s.user_id)) && !actor.superadmin) {
      throw new DomainError("FORBIDDEN", "Solo un Superadministrador puede cerrar sesiones de otro Superadministrador.");
    }
    await recordAudit(db, { ...auditBase(actor), entityType: "session", entityId: sessionId, action: "SESSION_REVOKED", result: "SUCCESS", reason, metadata: { userId: s.user_id } });
  });
}
