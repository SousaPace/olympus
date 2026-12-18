import "dotenv/config";
import { Client } from "pg";
import { migrate } from "../../scripts/migrate";

/**
 * Rebuilds the TEST database from scratch (schema dropped and migrated again) so every run starts
 * clean. Refuses any database whose name does not end in _test.
 */
export default async function setup() {
  const url = process.env.TEST_MIGRATE_DATABASE_URL;
  if (!url) throw new Error("TEST_MIGRATE_DATABASE_URL is not set");
  const c = new Client({ connectionString: url });
  await c.connect();
  try {
    const { rows } = await c.query<{ db: string }>("SELECT current_database() AS db");
    if (!rows[0].db.endsWith("_test")) throw new Error(`Refusing to reset non-test database ${rows[0].db}`);
    await c.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public; GRANT USAGE ON SCHEMA public TO olympus_app");
  } finally {
    await c.end();
  }
  await migrate(url, () => {});
}
