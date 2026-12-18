/**
 * Creates the FIRST superadministrator from the server console. Refuses if any active
 * superadministrator already exists (after that, accounts are created from the UI by an admin).
 * The password is read from the terminal without echo (or BOOTSTRAP_PASSWORD for automation) and
 * is temporary: it must be changed at the first sign-in.
 *
 *   pnpm user:bootstrap --username jsousa --first "Jesús Emiliano" --last "Sousa"
 */
import "dotenv/config";
import { parseArgs } from "node:util";
import { Client } from "pg";
import { createUser as createUserSchema } from "../src/domain/schemas";
import { hashPassword } from "../src/infrastructure/password";

async function readHidden(prompt: string): Promise<string> {
  if (process.env.BOOTSTRAP_PASSWORD) return process.env.BOOTSTRAP_PASSWORD;
  if (!process.stdin.isTTY) throw new Error("Run it in a terminal (or set BOOTSTRAP_PASSWORD).");
  process.stdout.write(prompt);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.setEncoding("utf8");
  return new Promise((resolve) => {
    let value = "";
    const onData = (ch: string) => {
      if (ch === "\r" || ch === "\n" || ch === "\u0004") {
        process.stdin.setRawMode(false);
        process.stdin.pause();
        process.stdin.off("data", onData);
        process.stdout.write("\n");
        resolve(value);
      } else if (ch === "\u0003") process.exit(130);
      else if (ch === "\u007f") value = value.slice(0, -1);
      else value += ch;
    };
    process.stdin.on("data", onData);
  });
}

async function main() {
  const { values } = parseArgs({ options: { username: { type: "string" }, first: { type: "string" }, last: { type: "string" }, email: { type: "string" } } });
  const password = await readHidden("Contraseña temporal: ");
  const d = createUserSchema.parse({ username: values.username, firstName: values.first, lastName: values.last, email: values.email ?? "", password });
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const db = new Client({ connectionString: url, options: "-c TimeZone=UTC" });
  await db.connect();
  try {
    await db.query("BEGIN");
    await db.query("SELECT pg_advisory_xact_lock(hashtext('olympus.superadmin-set'))");
    const existing = await db.query(
      `SELECT 1 FROM app_user u JOIN user_role ur ON ur.user_id = u.id JOIN role r ON r.id = ur.role_id
        WHERE r.is_system AND r.code = 'SUPERADMIN' AND u.status = 'ACTIVE' LIMIT 1`,
    );
    if (existing.rowCount) throw new Error("Ya existe un Superadministrador activo: crea las demás cuentas desde OLYMPUS.");
    const hash = await hashPassword(d.password);
    const u = await db.query<{ id: string }>(
      `INSERT INTO app_user (username, first_name, last_name, email, password_hash, must_change_password)
       VALUES ($1,$2,$3,$4,$5,true) RETURNING id`,
      [d.username, d.firstName, d.lastName, d.email, hash],
    );
    const userId = u.rows[0].id;
    await db.query("INSERT INTO user_role (user_id, role_id) SELECT $1, id FROM role WHERE code = 'SUPERADMIN' AND is_system", [userId]);
    await db.query(
      `INSERT INTO audit_event (actor_type, actor_username, entity_type, entity_id, action, result, after, hash)
       VALUES ('SYSTEM', 'console', 'user', $1, 'SUPERADMIN_BOOTSTRAPPED', 'SUCCESS', $2, '')`,
      [userId, JSON.stringify({ username: d.username, firstName: d.firstName, lastName: d.lastName, roles: ["SUPERADMIN"] })],
    );
    await db.query("COMMIT");
    console.log(`Superadministrador «${d.username}» creado. Deberá cambiar la contraseña al entrar.`);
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
