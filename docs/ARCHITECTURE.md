# Arquitectura de OLYMPUS

Estado: **Hito 1 (fundación)**, 2026-12-10. Este documento describe lo que existe. Lo que todavía es propuesta se marca así.

## Papel en el ecosistema

| App | Responsabilidad | Repositorio | Puerto (dev) |
|---|---|---|---|
| OLYMPUS | Administra y gobierna: identidad, permisos, catálogos maestros, configuración, auditoría | `works/olympus` | 3002 |
| ATLAS | Ejecuta y rastrea: cargas, rutas congeladas, inventario, embarques | `works/dashboard/.claude/worktrees/atlas` | 3001 |
| ARGOS | Visualiza y analiza: plano, Symphony, producción, planeación | `works/irl-tracking` | 3000 |

OLYMPUS **no** es un segundo sistema de inventario ni de producción. La información operativa sigue en el dominio que la genera (docs/DATA_OWNERSHIP.md).

## Tecnología (igual que ATLAS y ARGOS)

- Next.js 16.3 (App Router, Turbopack), React 19.2 y TypeScript estricto.
- PostgreSQL local (el mismo servidor que ATLAS y ARGOS), base `olympus`. Las pruebas usan `olympus_test`.
- `pg` con SQL explícito y migraciones SQL versionadas (`db/migrations`, `scripts/migrate.ts`). No usa ORM: los triggers y permisos de BD son parte del diseño (ver ADR-002).
- zod para validar entradas, Tailwind v4 con los tokens de ATLAS y ARGOS, y lucide-react.
- Sin Docker, Redis, colas ni servicios en la nube: no hacen falta para el hito 1.

## Capas (monolito modular)

```
src/domain/          reglas puras: autorización efectiva, anti-escalamiento, esquemas, errores
                     (ESLint prohíbe importar framework o persistencia aquí)
src/application/     casos de uso: autorizan → validan → transacción (cambio + auditoría)
src/infrastructure/  Postgres (pool, tx), sesiones, hash de contraseñas, auditoría, lectura de ATLAS, logger
src/app/             transporte: páginas (server components), server actions, /api/health
src/ui/              componentes visuales (kit copiado de ATLAS) y formateo
db/migrations/       DDL versionado; los archivos aplicados no se editan (checksum)
scripts/             migrador y alta del primer Superadministrador
tests/integration/   pruebas contra olympus_test (se reconstruye en cada corrida)
```

Regla: una server action no decide permisos. Solo obtiene el `Actor` de la sesión y llama al caso de uso. El caso de uso ejecuta `authorize()` en el servidor. Ocultar un botón nunca es la protección.

## Flujo de una operación administrativa

1. `getCurrentUser()` valida la cookie: compara el HMAC del token y revisa vencimiento absoluto, inactividad y cuenta ACTIVE. Luego **recalcula los permisos efectivos desde la BD** en cada request.
2. El caso de uso ejecuta `authorize(actor, permiso)` → `parse(zod)` → `tx(...)`.
3. Dentro de la transacción ocurren cuatro cosas: un bloqueo (`FOR UPDATE` y, si aplica, un advisory lock del conjunto de superadmins); la verificación de `row_version` (concurrencia optimista); las reglas de dominio (anti-escalamiento y último superadmin); y el cambio junto con `recordAudit()`.
4. Si la auditoría falla, el cambio se revierte. No puede existir un cambio exitoso sin su evento.

## Modelo de datos (migraciones 001–004)

- `application`: registro de apps (URL, salud y estado de integración). No se borra.
- `permission`: catálogo `<app>.<módulo>.<acción>` con riesgo y `enforced` (si la app dueña lo aplica hoy).
- `role`, `role_permission`: roles dinámicos. `SUPERADMIN` es un rol de sistema protegido.
- `app_user`, `user_application`, `user_role`, `user_permission_override` y `external_identity`.
- `user_session`: guarda solo el HMAC del token, nunca el token.
- `audit_event`: solo admite inserciones y está encadenado por hash (trigger y `audit_verify_chain()`). UPDATE, DELETE y TRUNCATE están bloqueados por trigger.
- Triggers anti-DELETE en tablas administrativas: se desactiva o archiva, nunca se borra.
- El rol de ejecución `olympus_app` no tiene DDL ni puede modificar la auditoría. Las migraciones corren como `olympus_owner`.

## Integración con ATLAS en este hito

`src/infrastructure/atlas-db.ts` abre una conexión de **solo lectura** (`default_transaction_read_only=on`) a `trazabilidad_real` para el catálogo de números de parte. Si ATLAS no responde, la pantalla lo dice explícitamente: "fuente no disponible" no significa "catálogo vacío". Riesgo conocido: usa el rol dueño de ATLAS (docs/KNOWN_ISSUES.md, KI-01).

## Navegación

Barra lateral colapsable, agrupada según el documento maestro: General, Identidad y seguridad, Catálogos, Producción, Planta, Trazabilidad, Tecnología, IA y Auditoría. Los módulos sin implementar aparecen en gris con su fase (F3…F8) y sin enlace. No hay pantallas simuladas. Cada módulo implementado solo aparece si el usuario tiene el permiso que su página exige en el servidor.

## Qué falta para que OLYMPUS sea "central" (propuesta, ver ROADMAP)

- **F2:** contrato de autorización para que ATLAS y ARGOS consulten a OLYMPUS (API_CONTRACTS §3), con identidades vinculadas y SSO.
- **F3+:** migrar cada catálogo usando los servicios de dominio de la app dueña, no SQL directo sobre su BD.
