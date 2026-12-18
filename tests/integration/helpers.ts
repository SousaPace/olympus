import { randomUUID } from "node:crypto";
import { authorityOf, type Actor } from "@/application/identity";
import { createUser } from "@/application/users";
import { q } from "@/infrastructure/db";
import { hashPassword } from "@/infrastructure/password";

let n = 0;
export const uniq = (p: string) => `${p}${Date.now().toString(36)}${(n++).toString(36)}`;

/** Seeds an ACTIVE superadmin straight in the DB (what scripts/bootstrap-superadmin.ts does). */
export async function seedSuperadmin(): Promise<string> {
  const [u] = await q<{ id: string }>(
    `INSERT INTO app_user (username, first_name, last_name, password_hash, must_change_password)
     VALUES ($1, 'Super', 'Admin', $2, false) RETURNING id`,
    [uniq("sa."), await hashPassword("superadmin-password-1")],
  );
  await q("INSERT INTO user_role (user_id, role_id) SELECT $1, id FROM role WHERE code = 'SUPERADMIN'", [u.id]);
  return u.id;
}

export async function actorFor(userId: string): Promise<Actor> {
  const [u] = await q<{ username: string }>("SELECT username FROM app_user WHERE id = $1", [userId]);
  const a = await authorityOf(userId);
  return { userId, username: u.username, sessionId: null, requestId: randomUUID(), ip: "127.0.0.1", userAgent: "vitest", permissions: a.permissions, superadmin: a.superadmin };
}

export async function newUser(actor: Actor, prefix = "u."): Promise<string> {
  const { id } = await createUser(actor, { username: uniq(prefix), password: "temporal-password-1", firstName: "Prueba", lastName: prefix });
  return id;
}

export const appId = async (code: string) => (await q<{ id: string }>("SELECT id FROM application WHERE code = $1", [code]))[0].id;
export const rowVersion = async (table: "app_user" | "role", id: string) => (await q<{ row_version: number }>(`SELECT row_version FROM ${table} WHERE id = $1`, [id]))[0].row_version;
