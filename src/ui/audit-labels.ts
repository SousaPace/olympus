/** Human labels for audit codes. Unknown codes are shown as they are (never hidden). */
const ACTIONS: Record<string, string> = {
  LOGIN_SUCCEEDED: "Inicio de sesión",
  LOGIN_FAILED: "Intento de acceso fallido",
  LOGIN_BLOCKED: "Acceso bloqueado por intentos",
  LOGOUT: "Cierre de sesión",
  USER_CREATED: "Creó un usuario",
  USER_UPDATED: "Editó datos de un usuario",
  USER_STATUS_CHANGED: "Cambió el estado de una cuenta",
  USER_PASSWORD_RESET: "Restableció una contraseña",
  USER_PASSWORD_CHANGED: "Cambió su contraseña",
  USER_ROLES_CHANGED: "Cambió los roles de un usuario",
  USER_APPLICATIONS_CHANGED: "Cambió las aplicaciones autorizadas",
  USER_PERMISSION_OVERRIDE_SET: "Creó una excepción de permiso",
  USER_PERMISSION_OVERRIDE_REMOVED: "Quitó una excepción de permiso",
  SESSION_REVOKED: "Cerró una sesión remotamente",
  ROLE_CREATED: "Creó un rol",
  ROLE_DUPLICATED: "Duplicó un rol",
  ROLE_UPDATED: "Editó un rol",
  ROLE_PERMISSIONS_CHANGED: "Cambió los permisos de un rol",
  ROLE_ARCHIVED: "Archivó un rol",
  ROLE_RESTORED: "Restauró un rol",
  APPLICATION_UPDATED: "Editó la configuración de una aplicación",
  AUDIT_CHAIN_VERIFIED: "Verificó la integridad de la auditoría",
  SUPERADMIN_BOOTSTRAPPED: "Creó el primer Superadministrador (consola)",
  USER_IMPORTED_FROM_ATLAS: "Importó un usuario de ATLAS (consola)",
};

export const actionLabel = (code: string) => ACTIONS[code] ?? code;

export const ENTITY_LABELS: Record<string, string> = {
  auth: "Acceso",
  user: "Usuario",
  role: "Rol",
  session: "Sesión",
  application: "Aplicación",
  audit: "Auditoría",
};

export const RESULT_LABELS: Record<string, string> = { SUCCESS: "Éxito", DENIED: "Denegado", FAILED: "Falló" };
