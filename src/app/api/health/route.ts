import pkg from "../../../../package.json";
import { pool } from "@/infrastructure/db";

/**
 * Health contract (docs/API_CONTRACTS.md): {status: "ok"|"degraded", db: "ok"|"down", app, version}.
 * Unauthenticated and without data: safe to expose on the plant network.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  let db: "ok" | "down" = "down";
  try {
    await pool().query("SELECT 1");
    db = "ok";
  } catch {}
  const body = { status: db === "ok" ? "ok" : "degraded", db, app: "olympus", version: pkg.version };
  return Response.json(body, { status: db === "ok" ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
