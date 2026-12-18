import "server-only";
import { randomUUID } from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { authorityOf, type Actor } from "@/application/identity";
import { pool } from "@/infrastructure/db";
import { SESSION_COOKIE, validateSession, type SessionRow } from "@/infrastructure/sessions";

export type CurrentUser = { session: SessionRow; actor: Actor };

/**
 * Validated once per request: session row + effective permissions read from the database, so a
 * revoked role, access or session stops working on the very next request.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = await validateSession(pool(), token);
  if (!session) return null;
  const h = await headers();
  const authority = await authorityOf(session.user_id);
  return {
    session,
    actor: {
      userId: session.user_id,
      username: session.username,
      sessionId: session.session_id,
      requestId: h.get("x-request-id") ?? randomUUID(),
      ip: clientIp(h),
      userAgent: h.get("user-agent"),
      permissions: authority.permissions,
      superadmin: authority.superadmin,
    },
  };
});

export function clientIp(h: Headers): string | null {
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
}

/** Pages: no session → login; a pending forced password change → that screen first. */
export async function requireUser(opts: { allowPasswordChange?: boolean } = {}): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar?expirada=1");
  if (user.session.must_change_password && !opts.allowPasswordChange) redirect("/cambiar-contrasena");
  return user;
}

/** Pages: also checks a permission; without it the page renders the 403 boundary (forbidden.tsx). */
export async function requirePermission(key: string): Promise<CurrentUser> {
  const user = await requireUser();
  if (!user.actor.permissions.has(key)) redirect(`/?denegado=${encodeURIComponent(key)}`);
  return user;
}
