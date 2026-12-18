/**
 * One-time copy of ATLAS accounts into OLYMPUS (owner's request, 2026-12-10). Idempotent: a username
 * that already exists in OLYMPUS is skipped, never overwritten.
 *
 * - The scrypt hash is copied as is (same format and parameters as ATLAS), so each person keeps
 *   their password; nobody sees it. It is a COPY: changing the password in one app does not change
 *   it in the other (until phase F2 unifies identities).
 * - Each account is linked to its ATLAS id in external_identity (history and future F2 link).
 * - Inactive in ATLAS → DISABLED here. ATLAS SUPERADMIN → OLYMPUS SUPERADMIN. Other ATLAS roles have
 *   no OLYMPUS equivalent yet (DECISIONS P-04): imported without a role, with access to ATLAS.
 * - ATLAS has only display_name: it goes to first_name; last_name is "—" until edited in OLYMPUS.
 *
 *   pnpm users:import-atlas [--test]   (--test writes to TEST_DATABASE_URL)
 */
import "dotenv/config";
import { Client } from "pg";

type AtlasUser = { id: string; username: string; display_name: string; role: string; active: boolean; password_hash: string };

async function main() {
  const test = process.argv.includes("--test");
  const target = test ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL;
  const source = process.env.ATLAS_DATABASE_URL;
  if (!target || !source) throw new Error("DATABASE_URL / TEST_DATABASE_URL and ATLAS_DATABASE_URL must be set");

  const atlas = new Client({ connectionString: source, options: "-c default_transaction_read_only=on" });
  await atlas.connect();
  const users = (
    await atlas.query<AtlasUser>("SELECT id, username, display_name, role::text, active, password_hash FROM app_user ORDER BY username")
  ).rows;
  await atlas.end();

  const db = new Client({ connectionString: target, options: "-c TimeZone=UTC" });
  await db.connect();
  try {
    await db.query("BEGIN");
    await db.query("SELECT pg_advisory_xact_lock(hashtext('olympus.superadmin-set'))");
    const appIds = Object.fromEntries((await db.query<{ code: string; id: string }>("SELECT code, id FROM application")).rows.map((r) => [r.code, r.id]));
    const [superRole] = (await db.query<{ id: string }>("SELECT id FROM role WHERE code = 'SUPERADMIN' AND is_system")).rows;
    for (const u of users) {
      const username = u.username.trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
        console.log(`omitido ${u.username}: nombre de usuario no válido en OLYMPUS`);
        continue;
      }
      if (!/^scrypt\$16384\$8\$1\$[^$]+\$[^$]+$/.test(u.password_hash)) {
        console.log(`omitido ${username}: formato de contraseña distinto al esperado`);
        continue;
      }
      const exists = await db.query("SELECT 1 FROM app_user WHERE username = $1", [username]);
      if (exists.rowCount) {
        console.log(`ya existe ${username}: sin cambios`);
        continue;
      }
      const status = u.active ? "ACTIVE" : "DISABLED";
      const { rows } = await db.query<{ id: string }>(
        `INSERT INTO app_user (username, first_name, last_name, status, status_reason, password_hash, must_change_password, password_changed_at)
         VALUES ($1, $2, '—', $3, $4, $5, false, now()) RETURNING id`,
        [username, u.display_name.trim() || username, status, u.active ? null : "Inactivo en ATLAS al importar", u.password_hash],
      );
      const id = rows[0].id;
      await db.query("INSERT INTO external_identity (user_id, application_id, external_id, external_username) VALUES ($1, $2, $3, $4)", [id, appIds.atlas, u.id, u.username]);
      const roles: string[] = [];
      if (u.role === "SUPERADMIN") {
        await db.query("INSERT INTO user_role (user_id, role_id) VALUES ($1, $2)", [id, superRole.id]);
        roles.push("SUPERADMIN");
      } else {
        await db.query("INSERT INTO user_application (user_id, application_id) VALUES ($1, $2)", [id, appIds.atlas]);
      }
      await db.query(
        `INSERT INTO audit_event (actor_type, actor_username, entity_type, entity_id, action, result, reason, after, metadata, hash)
         VALUES ('SYSTEM', 'console', 'user', $1, 'USER_IMPORTED_FROM_ATLAS', 'SUCCESS', 'Copia de usuarios de ATLAS pedida por el dueño', $2, $3, '')`,
        [
          id,
          JSON.stringify({ username, firstName: u.display_name, status, roles, applications: roles.length ? [] : ["atlas"] }),
          JSON.stringify({ atlasUserId: u.id, atlasRole: u.role, passwordCopied: true }),
        ],
      );
      console.log(`importado ${username} (${status}${roles.length ? ", " + roles.join(",") : `, ATLAS sin rol OLYMPUS; rol ATLAS ${u.role}`})`);
    }
    await db.query("COMMIT");
  } catch (e) {
    await db.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    await db.end();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
