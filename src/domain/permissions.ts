/**
 * OLYMPUS permission keys (enforced by this app). The catalog rows live in the database
 * (migration 002); this list is the compile-time contract the server checks against.
 * Keys follow <application>.<module>.<action>.
 */
export const P = {
  dashboardView: "olympus.dashboard.view",
  usersRead: "olympus.users.read",
  usersCreate: "olympus.users.create",
  usersUpdate: "olympus.users.update",
  usersDisable: "olympus.users.disable",
  usersResetPassword: "olympus.users.reset_password",
  usersAssignRoles: "olympus.users.assign_roles",
  usersGrantApps: "olympus.users.grant_apps",
  usersOverride: "olympus.users.override_permissions",
  sessionsRead: "olympus.sessions.read",
  sessionsRevoke: "olympus.sessions.revoke",
  rolesRead: "olympus.roles.read",
  rolesCreate: "olympus.roles.create",
  rolesUpdate: "olympus.roles.update",
  rolesArchive: "olympus.roles.archive",
  rolesManagePermissions: "olympus.roles.manage_permissions",
  permissionsRead: "olympus.permissions.read",
  permissionsSimulate: "olympus.permissions.simulate",
  applicationsRead: "olympus.applications.read",
  applicationsUpdate: "olympus.applications.update",
  auditRead: "olympus.audit.read",
  auditVerify: "olympus.audit.verify",
  productsRead: "olympus.products.read",
} as const;

export type OlympusPermission = (typeof P)[keyof typeof P];

export const SUPERADMIN_ROLE = "SUPERADMIN";
