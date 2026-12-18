# Permisos de OLYMPUS

## Modelo

RBAC dinámico con estas piezas:

- **Permiso:** `<aplicación>.<módulo>.<acción>`, en la tabla `permission`. Cada uno tiene `risk` (LOW, MEDIUM, HIGH o CRITICAL) y `enforced`:
  - `enforced = true`: la aplicación dueña lo verifica contra OLYMPUS hoy. Solo los permisos `olympus.*`.
  - `enforced = false`: está declarado en el catálogo y la matriz, pero la app (ATLAS o ARGOS) **todavía aplica su propia matriz en código**. Otorgarlo en OLYMPUS no cambia nada en esa app hasta F2. La interfaz lo avisa en cada lugar donde aparece.
- **Rol:** un conjunto de permisos de una o varias apps, creado desde la UI. `SUPERADMIN` es un rol de sistema protegido: tiene todos los permisos de todas las apps registradas y no se edita ni se archiva.
- **Acceso a aplicación** (`user_application`): sin acceso a una app, ningún rol otorga nada en ella.
- **Excepción individual** (`user_permission_override`): GRANT o DENY, con motivo obligatorio y vencimiento opcional.

## Precedencia (`src/domain/authorization.ts`, función `decide`)

1. Permiso inactivo en el catálogo → bloqueado.
2. Cuenta no ACTIVE → bloqueado.
3. DENY individual vigente → bloqueado. Ninguna combinación de roles lo evita.
4. Sin acceso a la aplicación del permiso → bloqueado (SUPERADMIN tiene acceso a todas).
5. Otorgado por un rol ACTIVE o por un GRANT individual vigente → permitido.
6. Si nada de lo anterior aplica → bloqueado (denegación por defecto).

Los roles archivados siguen asignados para conservar el historial, pero no otorgan nada.

La misma función responde tres cosas: la verificación del servidor, la pestaña "Permisos efectivos" y el simulador. Lo que muestra la pantalla es exactamente lo que aplica el servidor.

## Anti-escalamiento

- Un administrador solo puede otorgar o quitar permisos que él mismo tiene (`assertCanGrant`). Esto aplica a: editar los permisos de un rol, duplicar un rol, archivar o restaurar, y crear o quitar excepciones.
- Asignar o quitar un rol equivale a otorgar todos sus permisos (`assertCanAssignRole`).
- Solo un SUPERADMIN asigna SUPERADMIN, reactiva a un SUPERADMIN, restablece su contraseña o cierra sus sesiones.
- Nadie cambia su propio estado, roles, aplicaciones ni excepciones (`assertNotSelf`).
- **Último Superadministrador:** desactivarlo, suspenderlo o quitarle el rol se rechaza (`PROTECTED`). La operación se serializa con un advisory lock para que dos administradores no puedan dejar el sistema sin superadmin al mismo tiempo.
- Para dar acceso a una aplicación, el administrador debe tener acceso a ella.

## Cuándo aplica un cambio

En OLYMPUS, en la siguiente request del usuario afectado: los permisos se recalculan desde la BD en cada request y no hay caché. En ATLAS y ARGOS no aplica todavía (`enforced = false`), hasta el contrato F2.

## Catálogo actual

- OLYMPUS: 23 permisos (migración 002).
- ATLAS: 23 permisos, copiados de `atlas:src/domain/permissions.ts`.
- ARGOS: 4 permisos, de `argos:src/auth/permissions.ts`. La consulta en ARGOS no requiere login, por decisión del dueño.

Los roles de referencia del documento maestro (Administrador, Gerente, Supervisor, etc.) **no se crearon automáticamente**: no existe una definición aprobada de qué otorga cada uno (ver memoria "No inventar reglas de negocio"). Se crean desde Roles cuando el dueño defina su contenido.
