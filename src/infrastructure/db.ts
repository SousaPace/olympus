import "server-only";
import { Pool, type PoolClient, type QueryResultRow } from "pg";

/**
 * OLYMPUS database (runtime role olympus_app: no DDL, audit is insert-only). Sessions in UTC:
 * timestamps are always produced by the server.
 */
declare global {
  var __olympusPool: Pool | undefined;
}

function create(): Pool {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return new Pool({ connectionString: url, max: 5, options: "-c TimeZone=UTC", statement_timeout: 15_000 });
}

export function pool(): Pool {
  globalThis.__olympusPool ??= create();
  return globalThis.__olympusPool;
}

export type Db = Pick<PoolClient, "query">;

export async function q<R extends QueryResultRow>(sql: string, params: unknown[] = [], db: Db = pool()): Promise<R[]> {
  return (await db.query<R>(sql, params)).rows;
}

/** One transaction; the callback's audit events commit or roll back together with the change. */
export async function tx<T>(fn: (db: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool().connect();
  try {
    await client.query("BEGIN");
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}
