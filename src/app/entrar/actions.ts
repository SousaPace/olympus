"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { recordAudit } from "@/infrastructure/audit";
import { tx } from "@/infrastructure/db";
import { SESSION_ABSOLUTE_MS, SESSION_COOKIE, hashToken, login } from "@/infrastructure/sessions";
import { clientIp } from "../lib/session";

export type LoginState = { error?: string; username?: string };

const schema = z.object({ username: z.string().trim().min(1).max(60), password: z.string().min(1).max(200) });

export async function loginAction(_prev: LoginState, form: FormData): Promise<LoginState> {
  const parsed = schema.safeParse({ username: form.get("username"), password: form.get("password") });
  if (!parsed.success) return { error: "Escribe usuario y contraseña." };
  const h = await headers();
  // One transaction: the session and its LOGIN_* audit event commit together.
  const result = await tx((db) =>
    login(db, parsed.data, { ip: clientIp(h), userAgent: h.get("user-agent"), requestId: h.get("x-request-id") ?? randomUUID() }),
  );
  if (!result.ok) {
    return {
      username: parsed.data.username,
      error: result.reason === "LOCKED" ? "Demasiados intentos fallidos. Espera 5 minutos." : "Usuario o contraseña incorrectos.",
    };
  }
  (await cookies()).set(SESSION_COOKIE, result.token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
    path: "/",
    maxAge: SESSION_ABSOLUTE_MS / 1000,
  });
  redirect(result.mustChangePassword ? "/cambiar-contrasena" : "/");
}

export async function logoutAction() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await tx(async (db) => {
      const r = await db.query<{ id: string; user_id: string; username: string }>(
        `UPDATE user_session s SET revoked_at = now(), revoked_reason = 'Cierre de sesión', revoked_by = s.user_id
           FROM app_user u WHERE u.id = s.user_id AND s.token_hash = $1 AND s.revoked_at IS NULL
         RETURNING s.id, s.user_id, u.username`,
        [hashToken(token)],
      );
      const s = r.rows[0];
      if (s) {
        await recordAudit(db, { actorType: "USER", actorUserId: s.user_id, actorUsername: s.username, sessionId: s.id, entityType: "auth", entityId: s.user_id, action: "LOGOUT", result: "SUCCESS" });
      }
    });
  }
  store.delete(SESSION_COOKIE);
  redirect("/entrar");
}
