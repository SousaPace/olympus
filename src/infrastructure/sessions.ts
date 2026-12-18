import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import type { Db } from "./db";
import { q } from "./db";
import { DUMMY_HASH, verifyPassword } from "./password";
import { recordAudit } from "./audit";

export const SESSION_COOKIE = "olympus_session";

/**
 * Session policy (docs/SECURITY.md). OLYMPUS is an administrative desktop tool: absolute lifetime
 * plus an idle timeout. Values are provisional until the owner confirms them (DECISIONS ADR-006).
 */
export const SESSION_ABSOLUTE_MS = 10 * 60 * 60_000;
export const SESSION_IDLE_MS = 60 * 60_000;
const TOUCH_EVERY_MS = 60_000;

const MAX_FAILURES = 5;
const LOCK_MS = 5 * 60_000;

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set (>= 32 chars)");
  return s;
}

/** Only an HMAC of the token is stored: a database leak does not yield usable cookies. */
export function hashToken(token: string): string {
  return createHmac("sha256", secret()).update(token).digest("hex");
}

export type Tech = { ip: string | null; userAgent: string | null; requestId: string };

/** Brute-force brake read back from the audit trail, so it survives restarts. */
async function lockedUntil(db: Db, key: string, now: Date): Promise<Date | null> {
  const recent = await q<{ action: string; occurred_at: Date }>(
    `SELECT action, occurred_at FROM audit_event
      WHERE entity_type = 'auth' AND entity_id = $1 AND action IN ('LOGIN_FAILED', 'LOGIN_SUCCEEDED')
      ORDER BY chain_seq DESC LIMIT $2`,
    [key, MAX_FAILURES],
    db,
  );
  if (recent.length < MAX_FAILURES || recent.some((r) => r.action !== "LOGIN_FAILED")) return null;
  for (let i = 1; i < recent.length; i++) {
    if (recent[i - 1].occurred_at.getTime() - recent[i].occurred_at.getTime() >= LOCK_MS) return null;
  }
  const until = new Date(recent[0].occurred_at.getTime() + LOCK_MS);
  return until > now ? until : null;
}

export type LoginResult =
  | { ok: true; token: string; mustChangePassword: boolean }
  | { ok: false; reason: "INVALID" | "LOCKED" };

type UserRow = {
  id: string;
  username: string;
  password_hash: string | null;
  status: string;
  is_service_account: boolean;
  must_change_password: boolean;
};

export async function login(db: Db, input: { username: string; password: string }, tech: Tech): Promise<LoginResult> {
  const now = new Date();
  const username = input.username.trim().toLowerCase().slice(0, 60);
  const [user] = await q<UserRow>(
    "SELECT id, username, password_hash, status, is_service_account, must_change_password FROM app_user WHERE username = $1",
    [username],
    db,
  );
  const key = user?.id ?? username;
  const base = {
    actorType: "ANONYMOUS" as const,
    entityType: "auth",
    entityId: key,
    requestId: tech.requestId,
    ip: tech.ip,
    userAgent: tech.userAgent,
  };
  const until = await lockedUntil(db, key, now);
  if (until) {
    await recordAudit(db, { ...base, action: "LOGIN_BLOCKED", result: "DENIED", metadata: { username, lockedUntil: until.toISOString() } });
    return { ok: false, reason: "LOCKED" };
  }
  // Same work whether or not the user exists: response time does not reveal usernames.
  const valid = await verifyPassword(input.password, user?.password_hash ?? DUMMY_HASH);
  const failure = !user
    ? "UNKNOWN_USER"
    : user.is_service_account
      ? "SERVICE_ACCOUNT"
      : user.status !== "ACTIVE"
        ? `ACCOUNT_${user.status}`
        : !user.password_hash
          ? "NO_PASSWORD"
          : !valid
            ? "BAD_PASSWORD"
            : null;
  if (!user || failure) {
    await recordAudit(db, { ...base, action: "LOGIN_FAILED", result: "DENIED", metadata: { username, failure } });
    return { ok: false, reason: "INVALID" };
  }
  const token = randomBytes(32).toString("base64url");
  const [session] = await q<{ id: string }>(
    `INSERT INTO user_session (token_hash, user_id, expires_at, user_agent, ip)
     VALUES ($1, $2, now() + make_interval(secs => $3), $4, $5) RETURNING id`,
    [hashToken(token), user.id, SESSION_ABSOLUTE_MS / 1000, tech.userAgent?.slice(0, 300) ?? null, tech.ip],
    db,
  );
  await q("UPDATE app_user SET last_login_at = now() WHERE id = $1", [user.id], db);
  await recordAudit(db, {
    ...base,
    actorType: "USER",
    actorUserId: user.id,
    actorUsername: user.username,
    sessionId: session.id,
    action: "LOGIN_SUCCEEDED",
    result: "SUCCESS",
    metadata: { username },
  });
  return { ok: true, token, mustChangePassword: user.must_change_password };
}

export type SessionRow = {
  session_id: string;
  user_id: string;
  username: string;
  first_name: string;
  last_name: string;
  status: string;
  must_change_password: boolean;
  expires_at: Date;
  last_seen_at: Date;
};

/** Valid = not revoked, not past the absolute expiry, not idle too long, account ACTIVE. */
export async function validateSession(db: Db, token: string | undefined): Promise<SessionRow | null> {
  if (!token || token.length > 200) return null;
  const [row] = await q<SessionRow>(
    `SELECT s.id AS session_id, u.id AS user_id, u.username, u.first_name, u.last_name, u.status,
            u.must_change_password, s.expires_at, s.last_seen_at
       FROM user_session s JOIN app_user u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now()
        AND s.last_seen_at > now() - make_interval(secs => $2)
        AND u.status = 'ACTIVE' AND NOT u.is_service_account`,
    [hashToken(token), SESSION_IDLE_MS / 1000],
    db,
  );
  if (!row) return null;
  if (Date.now() - row.last_seen_at.getTime() > TOUCH_EVERY_MS) {
    await q("UPDATE user_session SET last_seen_at = now() WHERE id = $1", [row.session_id], db);
  }
  return row;
}

export async function revokeSessionsOf(db: Db, userId: string, reason: string, by: string | null): Promise<number> {
  const rows = await q(
    `UPDATE user_session SET revoked_at = now(), revoked_reason = $2, revoked_by = $3
      WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > now() RETURNING id`,
    [userId, reason, by],
    db,
  );
  return rows.length;
}
