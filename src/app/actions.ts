"use server";

/**
 * Server actions: transport only. Each resolves the actor from the session (server side), then
 * calls the application command, which authorizes, validates and audits. Nothing here decides
 * permissions.
 */
import { revalidatePath } from "next/cache";
import * as apps from "@/application/applications";
import { runAtlasCommand } from "@/application/atlas-config";
import { verifyAuditChain, type ChainCheck } from "@/application/audit";
import * as roles from "@/application/roles";
import * as users from "@/application/users";
import { runAction, UNAUTHENTICATED, type ActionResult } from "./lib/action-result";
import { getCurrentUser } from "./lib/session";

async function act<T>(name: string, fn: (actor: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>["actor"]) => Promise<T>, revalidate: string[] = []): Promise<ActionResult<T>> {
  const user = await getCurrentUser();
  if (!user) return UNAUTHENTICATED;
  const res = await runAction(name, () => fn(user.actor));
  if (res.ok) for (const p of revalidate) revalidatePath(p, "layout");
  return res;
}

const text = (form: FormData, k: string) => {
  const v = form.get(k);
  return typeof v === "string" ? v : "";
};

/* ───────── users ───────── */

export async function createUserAction(_prev: unknown, form: FormData): Promise<ActionResult<{ id: string }>> {
  return act(
    "createUser",
    (a) =>
      users.createUser(a, {
        username: text(form, "username"),
        password: text(form, "password"),
        firstName: text(form, "firstName"),
        lastName: text(form, "lastName"),
        employeeNumber: text(form, "employeeNumber"),
        email: text(form, "email"),
        department: text(form, "department"),
        jobTitle: text(form, "jobTitle"),
      }),
    ["/usuarios"],
  );
}

export async function updateProfileAction(userId: string, _prev: unknown, form: FormData): Promise<ActionResult<null>> {
  return act(
    "updateProfile",
    async (a) => {
      await users.updateProfile(
        a,
        userId,
        {
          firstName: text(form, "firstName"),
          lastName: text(form, "lastName"),
          employeeNumber: text(form, "employeeNumber"),
          email: text(form, "email"),
          department: text(form, "department"),
          jobTitle: text(form, "jobTitle"),
        },
        text(form, "rowVersion"),
      );
      return null;
    },
    ["/usuarios"],
  );
}

export async function setUserStatusAction(userId: string, status: string, reason: string, rowVersion: number): Promise<ActionResult<null>> {
  return act("setUserStatus", async (a) => (await users.setStatus(a, userId, { status, reason }, rowVersion), null), ["/usuarios", "/sesiones"]);
}

export async function resetPasswordAction(userId: string, password: string, reason: string): Promise<ActionResult<null>> {
  return act("resetPassword", async (a) => (await users.resetPassword(a, userId, { password, reason }), null), ["/usuarios", "/sesiones"]);
}

export async function setUserRolesAction(userId: string, roleIds: string[], reason: string): Promise<ActionResult<null>> {
  return act("setUserRoles", async (a) => (await users.setRoles(a, userId, roleIds, reason), null), ["/usuarios", "/roles"]);
}

export async function setUserAppsAction(userId: string, appIds: string[], reason: string): Promise<ActionResult<null>> {
  return act("setUserApps", async (a) => (await users.setApplications(a, userId, appIds, reason), null), ["/usuarios"]);
}

export async function setOverrideAction(userId: string, input: { permissionKey: string; effect: string; reason: string; expiresAt: string }): Promise<ActionResult<null>> {
  return act("setOverride", async (a) => (await users.setOverride(a, userId, input), null), ["/usuarios"]);
}

export async function removeOverrideAction(userId: string, permissionKey: string, reason: string): Promise<ActionResult<null>> {
  return act("removeOverride", async (a) => (await users.removeOverride(a, userId, permissionKey, reason), null), ["/usuarios"]);
}

export async function revokeSessionAction(sessionId: string, reason: string): Promise<ActionResult<null>> {
  return act("revokeSession", async (a) => (await users.revokeSession(a, sessionId, reason), null), ["/sesiones", "/usuarios"]);
}

export async function changeOwnPasswordAction(_prev: unknown, form: FormData): Promise<ActionResult<null>> {
  return act(
    "changeOwnPassword",
    async (a) => {
      await users.changeOwnPassword(a, {
        currentPassword: text(form, "currentPassword"),
        newPassword: text(form, "newPassword"),
        confirm: text(form, "confirm"),
      });
      return null;
    },
    ["/"],
  );
}

/* ───────── roles ───────── */

export async function createRoleAction(_prev: unknown, form: FormData): Promise<ActionResult<{ id: string }>> {
  return act(
    "createRole",
    (a) => roles.createRole(a, { code: text(form, "code"), name: text(form, "name"), description: text(form, "description") }, text(form, "copyFrom") || null),
    ["/roles"],
  );
}

export async function updateRoleAction(roleId: string, _prev: unknown, form: FormData): Promise<ActionResult<null>> {
  return act(
    "updateRole",
    async (a) => (await roles.updateRole(a, roleId, { name: text(form, "name"), description: text(form, "description") }, text(form, "rowVersion")), null),
    ["/roles"],
  );
}

export async function setRolePermissionsAction(roleId: string, keys: string[], reason: string, rowVersion: number): Promise<ActionResult<{ added: number; removed: number }>> {
  return act("setRolePermissions", (a) => roles.setRolePermissions(a, roleId, keys, reason, rowVersion), ["/roles", "/permisos", "/usuarios"]);
}

export async function setRoleArchivedAction(roleId: string, archived: boolean, reason: string, rowVersion: number): Promise<ActionResult<null>> {
  return act("setRoleArchived", async (a) => (await roles.setRoleArchived(a, roleId, { archived, reason }, rowVersion), null), ["/roles", "/usuarios"]);
}

/* ───────── applications ───────── */

export async function updateApplicationAction(appId: string, _prev: unknown, form: FormData): Promise<ActionResult<null>> {
  return act(
    "updateApplication",
    async (a) => {
      await apps.updateApplication(
        a,
        appId,
        {
          name: text(form, "name"),
          description: text(form, "description"),
          baseUrl: text(form, "baseUrl"),
          healthUrl: text(form, "healthUrl"),
          healthKind: text(form, "healthKind"),
          environment: text(form, "environment"),
          notes: text(form, "notes"),
        },
        text(form, "rowVersion"),
      );
      return null;
    },
    ["/aplicaciones", "/"],
  );
}

/* ───────── audit ───────── */

export async function verifyAuditChainAction(): Promise<ActionResult<ChainCheck>> {
  return act("verifyAuditChain", (a) => verifyAuditChain(a), ["/auditoria"]);
}

/* ───────── ATLAS configuration (relayed to ATLAS's own use cases) ───────── */

export async function atlasCommandAction(command: string, input: Record<string, unknown>, revalidate: string): Promise<ActionResult<unknown>> {
  const path = /^\/[a-z0-9/-]*$/.test(revalidate) ? revalidate : "/";
  return act(`atlas:${command}`, (a) => runAtlasCommand(a, command, input), [path]);
}
