import "server-only";

/**
 * HTTP client for ATLAS's administrative API (contract: docs/API_CONTRACTS.md §6, ATLAS side
 * OLY-019). ATLAS executes its own use cases (rules, idempotency, audit); OLYMPUS only relays.
 * The service token lives only in OLYMPUS's .env (ATLAS keeps its SHA-256).
 */
export type AtlasReply = { ok: true; data: unknown } | { ok: false; error: { code: string; message: string } };

export type AtlasCall =
  | { delivered: true; status: number; reply: AtlasReply }
  /** No answer: the change may or may not have happened; retrying with the same clientActionId is safe. */
  | { delivered: false; reason: string };

export async function postAtlasCommand(
  baseUrl: string,
  command: string,
  atlasActorId: string,
  body: { input: Record<string, unknown>; olympus: { userId: string; username: string; requestId: string } },
  timeoutMs = 10_000,
): Promise<AtlasCall> {
  const token = process.env.ATLAS_ADMIN_TOKEN;
  if (!token) return { delivered: false, reason: "Falta ATLAS_ADMIN_TOKEN en la configuración del servidor de OLYMPUS." };
  try {
    const res = await fetch(`${baseUrl.replace(/\/$/, "")}/api/v1/admin/config/${encodeURIComponent(command)}`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}`, "x-olympus-actor": atlasActorId },
      body: JSON.stringify(body),
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    });
    const json = (await res.json().catch(() => null)) as AtlasReply | null;
    if (json && typeof json === "object" && "ok" in json) return { delivered: true, status: res.status, reply: json };
    return {
      delivered: true,
      status: res.status,
      reply: {
        ok: false,
        error:
          res.status === 404
            ? { code: "SOURCE_UNAVAILABLE", message: "ATLAS todavía no expone la API administrativa (OLY-019): el cambio no se aplicó." }
            : { code: res.status === 401 ? "UNAUTHENTICATED" : "INTERNAL", message: `ATLAS respondió HTTP ${res.status}.` },
      },
    };
  } catch (e) {
    return { delivered: false, reason: (e as Error).name === "TimeoutError" ? `ATLAS no respondió en ${timeoutMs / 1000} s.` : "No se pudo conectar con ATLAS." };
  }
}
