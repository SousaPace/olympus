/**
 * Applies db/migrations/*.sql in name order, each in its own transaction, as the owner role
 * (MIGRATE_DATABASE_URL). Applied files are recorded with a checksum: editing an applied file is
 * refused (write a new migration instead). `--test` targets TEST_MIGRATE_DATABASE_URL.
 */
import "dotenv/config";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";

export async function migrate(url: string, log: (m: string) => void = console.log): Promise<void> {
  const dir = path.resolve(import.meta.dirname, "../db/migrations");
  const files = readdirSync(dir).filter((f) => /^\d{3}_.+\.sql$/.test(f)).sort();
  const client = new Client({ connectionString: url, options: "-c TimeZone=UTC" });
  await client.connect();
  try {
    await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`);
    const applied = new Map(
      (await client.query<{ name: string; checksum: string }>("SELECT name, checksum FROM schema_migrations"))
        .rows.map((r) => [r.name, r.checksum]),
    );
    for (const file of files) {
      const sql = readFileSync(path.join(dir, file), "utf8");
      const checksum = createHash("sha256").update(sql).digest("hex");
      const prev = applied.get(file);
      if (prev) {
        if (prev !== checksum) throw new Error(`${file} changed after being applied (checksum mismatch)`);
        continue;
      }
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query("INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)", [file, checksum]);
        await client.query("COMMIT");
        log(`applied ${file}`);
      } catch (e) {
        await client.query("ROLLBACK");
        throw new Error(`${file}: ${(e as Error).message}`);
      }
    }
  } finally {
    await client.end();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const url = process.argv.includes("--test")
    ? process.env.TEST_MIGRATE_DATABASE_URL
    : process.env.MIGRATE_DATABASE_URL;
  if (!url) {
    console.error("MIGRATE_DATABASE_URL / TEST_MIGRATE_DATABASE_URL is not set");
    process.exit(1);
  }
  migrate(url).then(
    () => console.log("migrations up to date"),
    (e) => {
      console.error(e.message);
      process.exit(1);
    },
  );
}
