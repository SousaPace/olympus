/**
 * Effective-permission resolution and anti-escalation rules. Pure functions: the same code answers
 * the server check, the user's "permisos efectivos" tab and the simulator, so what the screen
 * explains is exactly what the server enforces.
 *
 * Precedence (docs/PERMISSIONS.md):
 *   1. permission inactive in the catalog         → blocked
 *   2. account not ACTIVE                          → blocked
 *   3. individual DENY (not expired)               → blocked (no role combination overrides it)
 *   4. no access to the permission's application   → blocked (SUPERADMIN has access to every app)
 *   5. granted by an ACTIVE role or an individual GRANT (not expired) → allowed
 *   6. otherwise                                   → blocked (deny by default)
 */
import { DomainError } from "./errors";
import { SUPERADMIN_ROLE } from "./permissions";

export type UserStatus = "ACTIVE" | "SUSPENDED" | "DISABLED";
export type Risk = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type PermissionDef = {
  key: string;
  applicationCode: string;
  module: string;
  action: string;
  label: string;
  risk: Risk;
  enforced: boolean;
  active: boolean;
};

export type RoleGrant = {
  roleId: string;
  code: string;
  name: string;
  isSystem: boolean;
  status: "ACTIVE" | "ARCHIVED";
  permissionKeys: readonly string[];
};

export type Override = {
  permissionKey: string;
  effect: "GRANT" | "DENY";
  reason: string;
  expiresAt: Date | null;
};

export type Subject = {
  status: UserStatus;
  appCodes: ReadonlySet<string>;
  roles: readonly RoleGrant[];
  overrides: readonly Override[];
};

export type Source =
  | { kind: "SYSTEM_ROLE"; roleCode: string; roleName: string }
  | { kind: "ROLE"; roleCode: string; roleName: string }
  | { kind: "GRANT"; reason: string; expiresAt: Date | null };

export type BlockReason =
  | "PERMISSION_INACTIVE"
  | "ACCOUNT_INACTIVE"
  | "USER_DENY"
  | "NO_APP_ACCESS"
  | "NOT_GRANTED";

export type Decision = {
  permission: PermissionDef;
  allowed: boolean;
  sources: Source[];
  blockedBy: BlockReason | null;
  /** Human explanation, shown verbatim in the simulator. */
  explanation: string;
};

export const BLOCK_LABELS: Record<BlockReason, string> = {
  PERMISSION_INACTIVE: "El permiso está inactivo en el catálogo",
  ACCOUNT_INACTIVE: "La cuenta no está activa",
  USER_DENY: "Denegación individual",
  NO_APP_ACCESS: "Sin acceso a la aplicación",
  NOT_GRANTED: "Ningún rol ni excepción lo otorga",
};

const live = (o: Override, now: Date) => o.expiresAt === null || o.expiresAt > now;

export function isSuperadmin(subject: Pick<Subject, "roles">): boolean {
  return subject.roles.some((r) => r.isSystem && r.code === SUPERADMIN_ROLE && r.status === "ACTIVE");
}

export function decide(subject: Subject, permission: PermissionDef, now: Date): Decision {
  const block = (blockedBy: BlockReason, explanation: string, sources: Source[] = []): Decision => ({
    permission,
    allowed: false,
    sources,
    blockedBy,
    explanation,
  });

  const sources: Source[] = [];
  for (const role of subject.roles) {
    if (role.status !== "ACTIVE") continue;
    if (role.isSystem && role.code === SUPERADMIN_ROLE) {
      sources.push({ kind: "SYSTEM_ROLE", roleCode: role.code, roleName: role.name });
    } else if (role.permissionKeys.includes(permission.key)) {
      sources.push({ kind: "ROLE", roleCode: role.code, roleName: role.name });
    }
  }
  const override = subject.overrides.find((o) => o.permissionKey === permission.key && live(o, now));
  if (override?.effect === "GRANT") {
    sources.push({ kind: "GRANT", reason: override.reason, expiresAt: override.expiresAt });
  }

  if (!permission.active) return block("PERMISSION_INACTIVE", BLOCK_LABELS.PERMISSION_INACTIVE, sources);
  if (subject.status !== "ACTIVE") {
    return block("ACCOUNT_INACTIVE", `${BLOCK_LABELS.ACCOUNT_INACTIVE} (${subject.status})`, sources);
  }
  if (override?.effect === "DENY") {
    return block("USER_DENY", `${BLOCK_LABELS.USER_DENY}: ${override.reason}`, sources);
  }
  const superadmin = isSuperadmin(subject);
  if (!superadmin && !subject.appCodes.has(permission.applicationCode)) {
    return block(
      "NO_APP_ACCESS",
      `${BLOCK_LABELS.NO_APP_ACCESS} ${permission.applicationCode.toUpperCase()}`,
      sources,
    );
  }
  if (sources.length === 0) return block("NOT_GRANTED", BLOCK_LABELS.NOT_GRANTED);
  return {
    permission,
    allowed: true,
    sources,
    blockedBy: null,
    explanation: sources.map(describeSource).join(" · "),
  };
}

export function describeSource(s: Source): string {
  switch (s.kind) {
    case "SYSTEM_ROLE":
      return `Rol de sistema ${s.roleName}`;
    case "ROLE":
      return `Rol ${s.roleName}`;
    case "GRANT":
      return `Excepción individual: ${s.reason}`;
  }
}

export function resolve(subject: Subject, catalog: readonly PermissionDef[], now: Date): Decision[] {
  return catalog.map((p) => decide(subject, p, now));
}

export function allowedKeys(subject: Subject, catalog: readonly PermissionDef[], now: Date): Set<string> {
  return new Set(resolve(subject, catalog, now).filter((d) => d.allowed).map((d) => d.permission.key));
}

/* ─────────────── anti-escalation ─────────────── */

export type ActorAuthority = { userId: string; permissions: ReadonlySet<string>; superadmin: boolean };

/** An administrator can only hand out permissions they hold themselves. */
export function assertCanGrant(actor: ActorAuthority, keys: readonly string[]): void {
  if (actor.superadmin) return;
  const missing = keys.filter((k) => !actor.permissions.has(k));
  if (missing.length > 0) {
    throw new DomainError(
      "FORBIDDEN",
      `No puedes otorgar permisos que tú no tienes: ${missing.join(", ")}.`,
      { missing },
    );
  }
}

/** Assigning a role = granting all its permissions. SUPERADMIN can only be assigned by a SUPERADMIN. */
export function assertCanAssignRole(actor: ActorAuthority, role: Pick<RoleGrant, "code" | "isSystem" | "permissionKeys" | "status">): void {
  if (role.status !== "ACTIVE") throw new DomainError("CONFLICT", "El rol está archivado; restáuralo antes de asignarlo.");
  if (role.isSystem && role.code === SUPERADMIN_ROLE) {
    if (!actor.superadmin) {
      throw new DomainError("FORBIDDEN", "Solo un Superadministrador puede asignar el rol Superadministrador.");
    }
    return;
  }
  assertCanGrant(actor, role.permissionKeys);
}

/** Nobody edits their own access: prevents self-escalation and accidental self-lockout. */
export function assertNotSelf(actor: ActorAuthority, targetUserId: string, what: string): void {
  if (actor.userId === targetUserId) {
    throw new DomainError("FORBIDDEN", `No puedes ${what} de tu propia cuenta; pídelo a otro administrador.`);
  }
}

/**
 * The last ACTIVE superadmin cannot lose the role or the account (would leave the ecosystem
 * without anyone able to administer it).
 */
export function assertKeepsASuperadmin(activeSuperadminsAfter: number): void {
  if (activeSuperadminsAfter < 1) {
    throw new DomainError(
      "PROTECTED",
      "Operación bloqueada: dejaría el sistema sin ningún Superadministrador activo.",
    );
  }
}
