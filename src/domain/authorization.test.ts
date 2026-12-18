import { describe, expect, it } from "vitest";
import { assertCanAssignRole, assertCanGrant, assertKeepsASuperadmin, decide, type PermissionDef, type Subject } from "./authorization";

const perm = (key: string, over: Partial<PermissionDef> = {}): PermissionDef => ({
  key,
  applicationCode: key.split(".")[0],
  module: key.split(".")[1],
  action: key.split(".")[2],
  label: key,
  risk: "LOW",
  enforced: true,
  active: true,
  ...over,
});
const role = (code: string, keys: string[], over: Partial<Subject["roles"][number]> = {}) => ({ roleId: code, code, name: code, isSystem: false, status: "ACTIVE" as const, permissionKeys: keys, ...over });
const subject = (over: Partial<Subject> = {}): Subject => ({ status: "ACTIVE", appCodes: new Set(["olympus"]), roles: [], overrides: [], ...over });
const now = new Date("2026-12-10T12:00:00Z");
const P1 = perm("olympus.users.read");

describe("decide (precedence)", () => {
  it("denies by default", () => {
    expect(decide(subject(), P1, now)).toMatchObject({ allowed: false, blockedBy: "NOT_GRANTED" });
  });
  it("grants through an active role with app access", () => {
    expect(decide(subject({ roles: [role("R", [P1.key])] }), P1, now)).toMatchObject({ allowed: true });
  });
  it("needs access to the application", () => {
    expect(decide(subject({ appCodes: new Set(), roles: [role("R", [P1.key])] }), P1, now).blockedBy).toBe("NO_APP_ACCESS");
  });
  it("individual DENY beats roles and grants", () => {
    const s = subject({ roles: [role("R", [P1.key])], overrides: [{ permissionKey: P1.key, effect: "DENY", reason: "x", expiresAt: null }] });
    expect(decide(s, P1, now).blockedBy).toBe("USER_DENY");
  });
  it("expired overrides are ignored", () => {
    const s = subject({ overrides: [{ permissionKey: P1.key, effect: "GRANT", reason: "x", expiresAt: new Date("2026-12-01") }] });
    expect(decide(s, P1, now).allowed).toBe(false);
  });
  it("inactive account or permission blocks even the superadmin", () => {
    const sa = role("SUPERADMIN", [], { isSystem: true });
    expect(decide(subject({ status: "SUSPENDED", roles: [sa] }), P1, now).blockedBy).toBe("ACCOUNT_INACTIVE");
    expect(decide(subject({ roles: [sa] }), perm("olympus.x.y", { active: false }), now).blockedBy).toBe("PERMISSION_INACTIVE");
  });
  it("superadmin gets every app without explicit access", () => {
    expect(decide(subject({ appCodes: new Set(), roles: [role("SUPERADMIN", [], { isSystem: true })] }), perm("atlas.load.view"), now).allowed).toBe(true);
  });
  it("archived roles grant nothing", () => {
    expect(decide(subject({ roles: [role("R", [P1.key], { status: "ARCHIVED" })] }), P1, now).allowed).toBe(false);
  });
});

describe("anti-escalation", () => {
  const actor = { userId: "a", permissions: new Set(["olympus.users.read"]), superadmin: false };
  it("cannot grant what one does not hold", () => {
    expect(() => assertCanGrant(actor, ["olympus.users.create"])).toThrow(/no tienes/);
    expect(() => assertCanGrant(actor, ["olympus.users.read"])).not.toThrow();
  });
  it("only a superadmin assigns SUPERADMIN", () => {
    expect(() => assertCanAssignRole(actor, { code: "SUPERADMIN", isSystem: true, permissionKeys: [], status: "ACTIVE" })).toThrow();
  });
  it("never leaves the system without a superadmin", () => {
    expect(() => assertKeepsASuperadmin(0)).toThrow();
    expect(() => assertKeepsASuperadmin(1)).not.toThrow();
  });
});
