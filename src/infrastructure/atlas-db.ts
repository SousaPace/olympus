import "server-only";
import { Pool } from "pg";

/**
 * READ-ONLY connection to ATLAS (official source of the part-number catalog today).
 * Double lock: every transaction is read-only (default_transaction_read_only=on) and OLYMPUS only
 * issues SELECTs. Known risk (docs/KNOWN_ISSUES.md): the URL uses ATLAS's owner role because no
 * read-only role exists yet.
 */
declare global {
  var __atlasPool: Pool | null | undefined;
}

export function atlasPool(): Pool | null {
  if (globalThis.__atlasPool === undefined) {
    const url = process.env.ATLAS_DATABASE_URL;
    globalThis.__atlasPool = url
      ? new Pool({
          connectionString: url,
          max: 3,
          options: "-c default_transaction_read_only=on -c TimeZone=UTC",
          statement_timeout: 10_000,
          connectionTimeoutMillis: 4_000,
        })
      : null;
  }
  return globalThis.__atlasPool;
}
