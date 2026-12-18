import { z } from "zod";
import { assertCanGrant } from "@/domain/authorization";
import { DomainError, stale } from "@/domain/errors";
import { P } from "@/domain/permissions";
import * as S from "@/domain/schemas";
import { recordAudit } from "@/infrastructure/audit";
import { q, tx, type Db } from "@/infrastructure/db";
import { authorize, type Actor } from "./identity";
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

type RoleRow = { id: string; code: string; name: string; description: string | null; is_system: boolean; status: string; row_version: number };
const COLS = "id, code, name, description, is_system, status, row_version";

async function lockRole(db: Db, id: string): Promise<RoleRow> {
  const [r] = await q<RoleRow>(`SELECT ${COLS} FROM role WHERE id = $1 FOR UPDATE`, [id], db);
  if (!r) throw new DomainError("NOT_FOUND", "El rol no existe.");
  return r;
}

function protectedSystem(r: RoleRow) {
  if (r.is_system) throw new DomainError("PROTECTED", "Rol de sistema protegido: no se edita, no se archiva y sus permisos los define el sistema.");
}

const keyList = z.array(z.string().min(3).max(120)).max(500);

/** Creates a role, optionally duplicating another role's permissions (within the actor's authority). */
export async function createRole(actor: Actor, input: unknown, copyFromRoleId?: string | null): Promise<{ id: string }> {
  authorize(actor, P.rolesCreate);
  const d = parse(S.roleInput, input);
  try {
    return await tx(async (db) => {
      let keys: string[] = [];
      if (copyFromRoleId) {
        const [src] = await q<RoleRow>(`SELECT ${COLS} FROM role WHERE id = $1`, [copyFromRoleId], db);
        if (!src) throw new DomainError("NOT_FOUND", "El rol de origen no existe.");
        if (src.is_system) throw new DomainError("PROTECTED", "No se duplica un rol de sistema.");
        keys = (await q<{ permission_key: string }>("SELECT permission_key FROM role_permission WHERE role_id = $1", [src.id], db)).map((r) => r.permission_key);
        if (keys.length) {
          authorize(actor, P.rolesManagePermissions);
          assertCanGrant(actor, keys);
        }
      }
      const [row] = await q<RoleRow>(`INSERT INTO role (code, name, description) VALUES ($1,$2,$3) RETURNING ${COLS}`, [d.code, d.name, d.description], db);
      for (const k of keys) await q("INSERT INTO role_permission (role_id, permission_key, granted_by) VALUES ($1,$2,$3)", [row.id, k, actor.userId], db);
      await recordAudit(db, {
        ...auditBase(actor),
        entityType: "role",
        entityId: row.id,
        action: copyFromRoleId ? "ROLE_DUPLICATED" : "ROLE_CREATED",
        result: "SUCCESS",
        after: { ...row, permissions: keys },
        metadata: copyFromRoleId ? { copiedFrom: copyFromRoleId } : undefined,
      });
      return { id: row.id };
    });
  } catch (e) {
    if ((e as { code?: string }).code === "23505") throw new DomainError("CONFLICT", `Ya existe un rol con el código ${d.code}.`);
    throw e;
  }
}

const roleUpdate = S.roleInput.pick({ name: true, description: true });

export async function updateRole(actor: Actor, roleId: string, input: unknown, rowVersion: unknown): Promise<void> {
  authorize(actor, P.rolesUpdate);
  const d = parse(roleUpdate, input);
  const version = parse(S.rowVersion, rowVersion);
  await tx(async (db) => {
    const before = await lockRole(db, roleId);
    protectedSystem(before);
    if (before.row_version !== version) throw stale();
    const [after] = await q<RoleRow>(
      `UPDATE role SET name = $2, description = $3, updated_at = now(), row_version = row_version + 1 WHERE id = $1 RETURNING ${COLS}`,
      [roleId, d.name, d.description],
      db,
    );
    await recordAudit(db, { ...auditBase(actor), entityType: "role", entityId: roleId, action: "ROLE_UPDATED", result: "SUCCESS", before, after });
  });
}

/**
 * Replaces the role's permission set. Both added and removed keys must be within the actor's own
 * authority (no escalation, no stripping what one could not grant). Applies on the next request of
 * every holder in OLYMPUS; in other apps only once they consult OLYMPUS (see `enforced`).
 */
export async function setRolePermissions(actor: Actor, roleId: string, keysInput: unknown, reasonInput: unknown, rowVersion: unknown): Promise<{ added: number; removed: number }> {
  authorize(actor, P.rolesManagePermissions);
  const keys = [...new Set(parse(keyList, keysInput))];
  const reason = parse(S.reason, reasonInput);
  const version = parse(S.rowVersion, rowVersion);
  return tx(async (db) => {
    const role = await lockRole(db, roleId);
    protectedSystem(role);
    if (role.status !== "ACTIVE") throw new DomainError("CONFLICT", "El rol está archivado; restáuralo para cambiar sus permisos.");
    if (role.row_version !== version) throw stale();
    const known = new Set((await q<{ key: string }>("SELECT key FROM permission WHERE key = ANY($1::text[])", [keys], db)).map((r) => r.key));
    const unknown = keys.filter((k) => !known.has(k));
    if (unknown.length) throw new DomainError("NOT_FOUND", `Permisos inexistentes: ${unknown.join(", ")}.`);
    const current = (await q<{ permission_key: string }>("SELECT permission_key FROM role_permission WHERE role_id = $1", [roleId], db)).map((r) => r.permission_key);
    const added = keys.filter((k) => !current.includes(k));
    const removed = current.filter((k) => !keys.includes(k));
    if (!added.length && !removed.length) throw new DomainError("CONFLICT", "No hay cambios de permisos.");
    assertCanGrant(actor, [...added, ...removed]);
    for (const k of removed) await q("DELETE FROM role_permission WHERE role_id = $1 AND permission_key = $2", [roleId, k], db);
    for (const k of added) await q("INSERT INTO role_permission (role_id, permission_key, granted_by) VALUES ($1,$2,$3)", [roleId, k, actor.userId], db);
    await q("UPDATE role SET updated_at = now(), row_version = row_version + 1 WHERE id = $1", [roleId], db);
    const [{ n }] = await q<{ n: number }>("SELECT count(*)::int AS n FROM user_role WHERE role_id = $1", [roleId], db);
    await recordAudit(db, {
      ...auditBase(actor),
      entityType: "role",
      entityId: roleId,
      action: "ROLE_PERMISSIONS_CHANGED",
      result: "SUCCESS",
      reason,
      before: { permissions: current.sort() },
      after: { permissions: keys.sort() },
      metadata: { added, removed, usersAffected: n },
    });
    return { added: added.length, removed: removed.length };
  });
}

const archiveInput = z.object({ archived: z.boolean(), reason: S.reason });

/** Archived roles stay assigned (history) but grant nothing until restored. */
export async function setRoleArchived(actor: Actor, roleId: string, input: unknown, rowVersion: unknown): Promise<void> {
  authorize(actor, P.rolesArchive);
  const d = parse(archiveInput, input);
  const version = parse(S.rowVersion, rowVersion);
  await tx(async (db) => {
    const before = await lockRole(db, roleId);
    protectedSystem(before);
    if (before.row_version !== version) throw stale();
    const target = d.archived ? "ARCHIVED" : "ACTIVE";
    if (before.status === target) throw new DomainError("CONFLICT", d.archived ? "El rol ya está archivado." : "El rol ya está activo.");
    const keys = (await q<{ permission_key: string }>("SELECT permission_key FROM role_permission WHERE role_id = $1", [roleId], db)).map((r) => r.permission_key);
    assertCanGrant(actor, keys);
    const [after] = await q<RoleRow>(`UPDATE role SET status = $2, updated_at = now(), row_version = row_version + 1 WHERE id = $1 RETURNING ${COLS}`, [roleId, target], db);
    const [{ n }] = await q<{ n: number }>("SELECT count(*)::int AS n FROM user_role WHERE role_id = $1", [roleId], db);
    await recordAudit(db, {
      ...auditBase(actor),
      entityType: "role",
      entityId: roleId,
      action: d.archived ? "ROLE_ARCHIVED" : "ROLE_RESTORED",
      result: "SUCCESS",
      reason: d.reason,
      before,
      after,
      metadata: { usersAffected: n },
    });
  });
}
