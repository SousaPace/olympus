import { describe, expect, it } from "vitest";
import { verifyAuditChain } from "@/application/audit";
import { effectiveDecisions } from "@/application/identity";
import { createRole, setRolePermissions, setRoleArchived } from "@/application/roles";
import { resetPassword, setApplications, setOverride, setRoles, setStatus, updateProfile } from "@/application/users";
import { P } from "@/domain/permissions";
import { pool, q } from "@/infrastructure/db";
import { login, validateSession } from "@/infrastructure/sessions";
import { actorFor, appId, newUser, rowVersion, seedSuperadmin, uniq } from "./helpers";

const tech = { ip: "127.0.0.1", userAgent: "vitest", requestId: "test" };
const decisionOf = async (userId: string, key: string) => (await effectiveDecisions(userId))!.find((d) => d.permission.key === key)!;
const codeOf = (p: Promise<unknown>) => p.then(() => "OK", (e: { code?: string }) => e.code);

describe("users, applications and roles", () => {
  it("gives access exclusively to ATLAS, then revokes it", async () => {
    const sa = await actorFor(await seedSuperadmin());
    const user = await newUser(sa);
    const role = await createRole(sa, { code: uniq("ATLAS_VIEW_").toUpperCase(), name: "Consulta ATLAS" });
    await setRolePermissions(sa, role.id, ["atlas.load.view"], "rol de consulta", await rowVersion("role", role.id));
    await setRoles(sa, user, [role.id], "asignación inicial");

    // Role alone grants nothing without access to the application.
    expect((await decisionOf(user, "atlas.load.view")).blockedBy).toBe("NO_APP_ACCESS");
    await setApplications(sa, user, [await appId("atlas")], "acceso a ATLAS");
    expect((await decisionOf(user, "atlas.load.view")).allowed).toBe(true);
    expect((await decisionOf(user, P.usersRead)).allowed).toBe(false);

    await setApplications(sa, user, [], "revocar acceso");
    const after = await decisionOf(user, "atlas.load.view");
    expect(after.allowed).toBe(false);
    expect(after.blockedBy).toBe("NO_APP_ACCESS");
  });

  it("an individual DENY beats any role", async () => {
    const sa = await actorFor(await seedSuperadmin());
    const user = await newUser(sa);
    const role = await createRole(sa, { code: uniq("R_").toUpperCase(), name: "Lector usuarios" });
    await setRolePermissions(sa, role.id, [P.usersRead], "configuración de prueba", await rowVersion("role", role.id));
    await setRoles(sa, user, [role.id], "asignación de prueba");
    await setApplications(sa, user, [await appId("olympus")], "asignación de prueba");
    expect((await decisionOf(user, P.usersRead)).allowed).toBe(true);
    await setOverride(sa, user, { permissionKey: P.usersRead, effect: "DENY", reason: "investigación" });
    const d = await decisionOf(user, P.usersRead);
    expect(d.allowed).toBe(false);
    expect(d.blockedBy).toBe("USER_DENY");
  });

  it("an administrator cannot grant more than they hold, nor touch their own access", async () => {
    const sa = await actorFor(await seedSuperadmin());
    const adminId = await newUser(sa, "admin.");
    const limited = await createRole(sa, { code: uniq("LIMITED_").toUpperCase(), name: "Admin limitado" });
    await setRolePermissions(sa, limited.id, [P.usersRead, P.usersAssignRoles, P.usersOverride, P.rolesRead, P.rolesManagePermissions], "configuración de prueba", await rowVersion("role", limited.id));
    await setRoles(sa, adminId, [limited.id], "asignación de prueba");
    await setApplications(sa, adminId, [await appId("olympus")], "asignación de prueba");
    const admin = await actorFor(adminId);

    const powerful = await createRole(sa, { code: uniq("POWER_").toUpperCase(), name: "Poderoso" });
    await setRolePermissions(sa, powerful.id, [P.usersCreate], "configuración de prueba", await rowVersion("role", powerful.id));
    const target = await newUser(sa);

    expect(await codeOf(setRoles(admin, target, [powerful.id], "escalar"))).toBe("FORBIDDEN");
    expect(await codeOf(setOverride(admin, target, { permissionKey: P.usersCreate, effect: "GRANT", reason: "escalar" }))).toBe("FORBIDDEN");
    expect(await codeOf(setRoles(admin, adminId, [limited.id, powerful.id], "a mí mismo"))).toBe("FORBIDDEN");
    const superadminRole = (await q<{ id: string }>("SELECT id FROM role WHERE code = 'SUPERADMIN'"))[0].id;
    expect(await codeOf(setRoles(admin, target, [superadminRole], "escalar"))).toBe("FORBIDDEN");
    // Within its authority it works.
    const mine = await createRole(sa, { code: uniq("MINE_").toUpperCase(), name: "Dentro" });
    await setRolePermissions(sa, mine.id, [P.usersRead], "configuración de prueba", await rowVersion("role", mine.id));
    expect(await codeOf(setRoles(admin, target, [mine.id], "permitido"))).toBe("OK");
    // Cannot widen a role beyond its own authority either.
    expect(await codeOf(setRolePermissions(admin, mine.id, [P.usersRead, P.usersCreate], "escalar", await rowVersion("role", mine.id)))).toBe("FORBIDDEN");
  });

  it("protects the last active superadministrator", async () => {
    // Fresh state for this rule: disable every other superadmin first.
    const keeper = await seedSuperadmin();
    const sa = await actorFor(keeper);
    const others = await q<{ id: string }>(
      `SELECT u.id FROM app_user u JOIN user_role ur ON ur.user_id = u.id JOIN role r ON r.id = ur.role_id
        WHERE r.code = 'SUPERADMIN' AND u.status = 'ACTIVE' AND u.id <> $1`,
      [keeper],
    );
    for (const o of others) await setStatus(sa, o.id, { status: "DISABLED", reason: "limpieza de prueba" }, await rowVersion("app_user", o.id));

    const adminId = await newUser(sa, "disabler.");
    const role = await createRole(sa, { code: uniq("DISABLER_").toUpperCase(), name: "Desactivador" });
    await setRolePermissions(sa, role.id, [P.usersDisable], "configuración de prueba", await rowVersion("role", role.id));
    await setRoles(sa, adminId, [role.id], "asignación de prueba");
    await setApplications(sa, adminId, [await appId("olympus")], "asignación de prueba");
    const admin = await actorFor(adminId);
    expect(await codeOf(setStatus(admin, keeper, { status: "DISABLED", reason: "intento" }, await rowVersion("app_user", keeper)))).toBe("PROTECTED");
    expect((await q<{ status: string }>("SELECT status FROM app_user WHERE id = $1", [keeper]))[0].status).toBe("ACTIVE");
  });

  it("rejects an edit made on a stale version", async () => {
    const sa = await actorFor(await seedSuperadmin());
    const user = await newUser(sa);
    const v = await rowVersion("app_user", user);
    await updateProfile(sa, user, { firstName: "Primera", lastName: "Edición" }, v);
    expect(await codeOf(updateProfile(sa, user, { firstName: "Segunda", lastName: "Edición" }, v))).toBe("STALE_STATE");
    expect((await q<{ first_name: string }>("SELECT first_name FROM app_user WHERE id = $1", [user]))[0].first_name).toBe("Primera");
  });

  it("archived roles stop granting", async () => {
    const sa = await actorFor(await seedSuperadmin());
    const user = await newUser(sa);
    const role = await createRole(sa, { code: uniq("ARCH_").toUpperCase(), name: "Archivable" });
    await setRolePermissions(sa, role.id, [P.auditRead], "configuración de prueba", await rowVersion("role", role.id));
    await setRoles(sa, user, [role.id], "asignación de prueba");
    await setApplications(sa, user, [await appId("olympus")], "asignación de prueba");
    expect((await decisionOf(user, P.auditRead)).allowed).toBe(true);
    await setRoleArchived(sa, role.id, { archived: true, reason: "ya no se usa" }, await rowVersion("role", role.id));
    expect((await decisionOf(user, P.auditRead)).allowed).toBe(false);
  });
});

describe("sessions", () => {
  it("disabling an account revokes its sessions; a reset forces a password change", async () => {
    const sa = await actorFor(await seedSuperadmin());
    const user = await newUser(sa);
    const [{ username }] = await q<{ username: string }>("SELECT username FROM app_user WHERE id = $1", [user]);
    const res = await login(pool(), { username, password: "temporal-password-1" }, tech);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.mustChangePassword).toBe(true);
    expect(await validateSession(pool(), res.token)).not.toBeNull();

    await setStatus(sa, user, { status: "SUSPENDED", reason: "prueba" }, await rowVersion("app_user", user));
    expect(await validateSession(pool(), res.token)).toBeNull();
    const again = await login(pool(), { username, password: "temporal-password-1" }, tech);
    expect(again.ok).toBe(false);

    await setStatus(sa, user, { status: "ACTIVE", reason: "vuelve" }, await rowVersion("app_user", user));
    await resetPassword(sa, user, { password: "otra-temporal-123", reason: "olvidó" });
    const after = await login(pool(), { username, password: "otra-temporal-123" }, tech);
    expect(after.ok && after.mustChangePassword).toBe(true);
  });

  it("locks sign-in after 5 consecutive failures", async () => {
    const sa = await actorFor(await seedSuperadmin());
    const user = await newUser(sa);
    const [{ username }] = await q<{ username: string }>("SELECT username FROM app_user WHERE id = $1", [user]);
    for (let i = 0; i < 5; i++) expect((await login(pool(), { username, password: "mala" }, tech)).ok).toBe(false);
    const locked = await login(pool(), { username, password: "temporal-password-1" }, tech);
    expect(locked).toEqual({ ok: false, reason: "LOCKED" });
  });
});

describe("audit", () => {
  it("records every administrative change, and the trail cannot be edited or deleted", async () => {
    const sa = await actorFor(await seedSuperadmin());
    const user = await newUser(sa);
    const events = await q<{ action: string; actor_username: string }>("SELECT action, actor_username FROM audit_event WHERE entity_id = $1", [user]);
    expect(events.map((e) => e.action)).toContain("USER_CREATED");
    expect(events[0].actor_username).toBe(sa.username);

    await expect(q("UPDATE audit_event SET reason = 'x' WHERE entity_id = $1", [user])).rejects.toThrow();
    await expect(q("DELETE FROM audit_event WHERE entity_id = $1", [user])).rejects.toThrow();
    await expect(q("DELETE FROM app_user WHERE id = $1", [user])).rejects.toThrow();

    const check = await verifyAuditChain({ ...sa, permissions: new Set([...sa.permissions]) });
    expect(check.intact).toBe(true);
  });

  it("a failed change leaves neither the change nor an audit event", async () => {
    const sa = await actorFor(await seedSuperadmin());
    const before = (await q<{ n: number }>("SELECT count(*)::int AS n FROM audit_event"))[0].n;
    const name = uniq("dup.");
    await newUser(sa, name);
    const mid = (await q<{ n: number }>("SELECT count(*)::int AS n FROM audit_event"))[0].n;
    expect(mid).toBe(before + 1);
    const [{ username }] = await q<{ username: string }>("SELECT username FROM app_user ORDER BY created_at DESC LIMIT 1");
    const { createUser } = await import("@/application/users");
    expect(await codeOf(createUser(sa, { username, password: "temporal-password-1", firstName: "A", lastName: "B" }))).toBe("CONFLICT");
    expect((await q<{ n: number }>("SELECT count(*)::int AS n FROM audit_event"))[0].n).toBe(mid);
  });
});
