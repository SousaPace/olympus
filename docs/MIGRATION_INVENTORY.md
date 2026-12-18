# Inventario de migración administrativa (ATLAS + ARGOS → OLYMPUS)

> Fecha: 2026-12-10 · Auditoría **solo lectura** de código y BD. Nada se modificó en ATLAS ni en ARGOS.
> Convenciones de cita:
> - `atlas:` = `works/dashboard/.claude/worktrees/atlas/` (rama `atlas`, HEAD `4f198ff` **+ cambios sin commit** del 2026-12-09/10: OLY-010/011/013; las citas son del árbol de trabajo).
> - `argos:` = `works/irl-tracking/` (rama `feat/mapa-planta-fase1`, HEAD `4cfcf51` **+ cambios sin commit**, incl. migración `016_attendance.sql`).
> - `oly:` = `works/olympus/`.
> - `BA§n` / `BG§n` = sección n del briefing `~/olympus-briefings/atlas.md` / `argos.md` (2026-12-09).
> - `BD-ATLAS` = consulta SELECT de solo lectura a `trazabilidad_real` hecha el 2026-12-10.
> Estado: todo **Pendiente** salvo lo marcado **Base en OLYMPUS (F1), ATLAS sigue siendo fuente** (OLYMPUS ya tiene usuarios/roles/catálogo de permisos/registro de apps/auditoría propios —`oly:db/migrations/001_foundation.sql`, `002_registry_seed.sql`— y lectura de PN de ATLAS —`oly:src/application/products.ts`, `oly:src/infrastructure/atlas-db.ts`).
> Fases: F2 identidad · F3 catálogos · F4 producción · F5 planta · F6 adm. operativa · F7 tecnología.

## Índice

| ID | Funcionalidad | App | Ruta UI actual | Nav OLYMPUS | Fase | Estado |
|---|---|---|---|---|---|---|
| A01 | Productos (alta, edición, activar/desactivar) | ATLAS | `/admin/configuracion?tab=productos` | Catálogos | F3 | Base en OLYMPUS (F1, solo lectura), ATLAS sigue siendo fuente |
| A02 | Precios por PN (programar, cancelar, corregir) | ATLAS | `/admin/configuracion?tab=productos` | Catálogos | F3 | Base en OLYMPUS (F1, solo lectura del vigente), ATLAS sigue siendo fuente |
| A03 | Editor de ruta de producto (versiones) | ATLAS | `/admin/configuracion?tab=productos` | Catálogos | F3 | Pendiente |
| A04 | Procesos (operaciones ERP) | ATLAS | `/admin/configuracion?tab=procesos` | Catálogos | F3 | Pendiente |
| A05 | Metas de producción (`production_target`) | ATLAS | `/admin/configuracion?tab=metas` | Producción | F4 | Pendiente |
| A06 | Usuarios ATLAS (alta, nombre, rol, activo, contraseña) | ATLAS | `/admin/configuracion?tab=usuarios` | Identidad y seguridad | F2 | Base en OLYMPUS (F1), ATLAS sigue siendo fuente |
| A07 | Roles y matriz de permisos ATLAS (código) | ATLAS | — (código) | Identidad y seguridad | F2 | Base en OLYMPUS (F1, catálogo no aplicado), ATLAS sigue siendo fuente |
| A08 | Sesiones ATLAS, freno de login | ATLAS | `/login` | Identidad y seguridad | F2 | Pendiente |
| A09 | Motivos (HOLD, retrabajo, pérdida, scrap) | ATLAS | `/admin/configuracion?tab=motivos` | Catálogos | F3 | Pendiente |
| A10 | Turnos versionados + zona horaria de planta | ATLAS | `/admin/configuracion?tab=turnos` | Producción | F4 | Pendiente |
| A11 | Parámetros de impresión Zebra | ATLAS | `/admin/configuracion?tab=parametros` | Tecnología | F7 | Pendiente |
| A12 | Importación del catálogo real (CLI) | ATLAS | — (CLI `pnpm catalog:import`) | Catálogos | F3 | Pendiente |
| A13 | Alta de usuario por CLI | ATLAS | — (CLI `pnpm user:create`) | Identidad y seguridad | F2 | Pendiente |
| A14 | Modo de datos MOCK/REAL | ATLAS | — (env + `system_config`) | Tecnología | F7 | Pendiente |
| A15 | Ubicaciones de inventario físico | ATLAS | `/admin/inventario-fisico` | Trazabilidad | F6 | Pendiente |
| A16 | Campañas de inventario físico (gestión) | ATLAS | `/admin/inventario-fisico/[id]` | Trazabilidad | F6 | Pendiente |
| A17 | Shop orders | ATLAS | — (alta implícita en `/tickets/nuevo`) | Trazabilidad | F6 | Pendiente |
| A18 | Corrección de PN de una carga | ATLAS | `/admin/cargas/[code]` | Trazabilidad | F6 | Pendiente |
| A19 | Intervenciones admin sobre cargas (aumento, retrabajo admin, HOLD) | ATLAS | `/admin/cargas/[code]`, `/piso/carga/[code]` | Trazabilidad | F6 | Pendiente |
| A20 | Auditoría de configuración y operación (`audit_log`) | ATLAS | pie de cada pestaña de Configuración | Auditoría | F6 | Pendiente |
| A21 | Salud / registro de la app | ATLAS | `GET /api/health` | Tecnología | F7 | Base en OLYMPUS (F1, registro `application`), ATLAS sigue siendo fuente |
| G01 | Login ARGOS con usuarios de ATLAS + sesiones propias | ARGOS | `/entrar` | Identidad y seguridad | F2 | Pendiente |
| G02 | Matriz de permisos ARGOS + `NAV_TABS` (código) | ARGOS | — (código) | Identidad y seguridad | F2 | Base en OLYMPUS (F1, catálogo no aplicado), ARGOS sigue siendo fuente |
| G03 | Modo consulta pública (sin login) + login-first | ARGOS | `/entrar`, `/entrar/consulta` | Identidad y seguridad | F2 | Pendiente |
| G04 | Editor del plano de planta (layout) | ARGOS | `/editor` | Planta | F5 | Pendiente |
| G05 | Captura del almacén FG/WIP (cajas) | ARGOS | `/almacen` | Trazabilidad | F6 | Pendiente |
| G06 | Planeador: importación ERP (Schedule + PERP1001) | ARGOS | `/planeador` (panel importar) | Producción | F6 | Pendiente |
| G07 | Planeador: órdenes, split, candado, auto-plan, deshacer | ARGOS | `/planeador` | Producción | F6 | Pendiente |
| G08 | Moldes: cavidades y tiros/h (Excel, Symphony, manual) | ARGOS | `/planeador` (tabla de moldes) | Planta | F5 | Pendiente |
| G09 | Máquinas permitidas por molde y tiempo de cambio | ARGOS | `/planeador` | Planta | F5 | Pendiente |
| G10 | Catálogo de máquinas DCM y serial Symphony (código) | ARGOS | — (código) | Planta | F5 | Pendiente |
| G11 | Rutas ERP múltiples (`routings:import`) | ARGOS | — (CLI) | Catálogos | F3 | Pendiente |
| G12 | Lugar de cada paso de ruta en el plano (código) | ARGOS | — (código) | Planta | F5 | Pendiente |
| G13 | Nombres de proceso dados por planta (código) | ARGOS | — (código) | Catálogos | F3 | Pendiente |
| G14 | Asistencia: importación Tress XLS + departamentos | ARGOS | `/asistencia` + CLI `attendance:import` | Producción | F6 | Pendiente |
| G15 | Meta diaria de planta (`machine_day_standard`) | ARGOS | `/produccion` (solo lectura) | Producción | F4 | Pendiente |
| G16 | Turnos Symphony y calendario del planeador (código) | ARGOS | — (código) | Producción | F4 | Pendiente |
| G17 | Umbrales de "Atención operativa" (código) | ARGOS | `/`, `/produccion` | Producción (IA: insights) | F4 | Pendiente |
| G18 | Configuración de integraciones (URLs/BD en `.env`) | ARGOS | — (`.env`) | Tecnología | F7 | Pendiente |
| G19 | Colector de historia Symphony y su salud | ARGOS | — (proceso `pnpm collector`) | Tecnología | F7 | Pendiente |
| G20 | Scripts de mantenimiento (backfill, recover:hours, audit:metrics) | ARGOS | — (CLI) | Tecnología | F7 | Pendiente |

Grupo **General**: ninguna función actual de ATLAS/ARGOS cae ahí (es el tablero propio de OLYMPUS). Grupo **IA**: no hay función administrativa actual; los umbrales/insights de G17 son los candidatos (ver G17).

---

## Detalle — ATLAS

### A01 · Productos
| Campo | Valor |
|---|---|
| App actual | ATLAS |
| Ruta UI | `/admin/configuracion?tab=productos` (`atlas:src/app/admin/configuracion/page.tsx:29-37,154`) |
| Endpoint / server action | `configCommandAction("createProduct"|"updateProduct"|"setProductActive")` (`atlas:src/app/admin/configuracion/actions.ts:46-69,153-166`) |
| Servicio | `atlas:src/application/configuration/products.ts:21,66,95` (vía `configAction` → `assertCan(config.manage)` en `shared.ts:36`) |
| Tabla | `product` (`atlas:prisma/schema.prisma:262-277`) |
| Fuente oficial | Hoy ATLAS (`trazabilidad_real`), poblado una vez desde `data/source/bd_inicial_trazabilidad.xlsx` (A12). Origen real del PN: ERP (no conectado, BA§9) |
| Permiso hoy | ver `admin.view`; cambiar `config.manage` = ADMIN, SUPERADMIN (`atlas:src/domain/permissions.ts:46-48`) |
| Dependencias | A02 precios, A03 rutas, A05 metas, cargas (`load.product_id`) |
| Riesgos | Desactivar ya **no** bloquea cargas nuevas (OLY-013 sin commit, `products.ts:92-94`, `create.ts:76`); `data_review_status` REVIEW en 440 marcas (BA§4); nunca borrar (FK RESTRICT, `migrations/…init/migration.sql:560`) |
| Consumidores | ATLAS (`/tickets/nuevo`), ARGOS (`argos:src/atlas/part-route-query.ts`, `plant-query.ts`, validación de almacén `argos:src/app/api/warehouse/route.ts:28`), OLYMPUS (`oly:src/application/products.ts`) |
| Nueva ubicación | Catálogos → Números de parte |
| Estrategia | 1) mantener lectura (hecho F1); 2) F3: escritura desde OLYMPUS **llamando a un API/caso de uso de ATLAS** (no SQL directo) o mover master a OLYMPUS con réplica a ATLAS — decisión pendiente; preservar BR-38/BR-46 |
| Fase | F3 |
| Estado | Base en OLYMPUS (F1), ATLAS sigue siendo fuente |
| Aceptación | Alta/edición/activación desde OLYMPUS crea fila en ATLAS con `audit_log` equivalente (acción, before/after, motivo obligatorio en desactivar); ARGOS y ATLAS ven el cambio sin reinicio; PN duplicado rechazado; ninguna eliminación física |

### A02 · Precios por PN
| Campo | Valor |
|---|---|
| Ruta UI | `/admin/configuracion?tab=productos` |
| Action | `schedulePrice` (fecha → 00:00 hora planta, `actions.ts:74-94`), `cancelPrice`, `correctPrice` |
| Servicio | `atlas:src/application/configuration/products.ts:136,184,217` |
| Tabla | `product_price` + función `product_price_at()` y trigger `product_price_guard` (`atlas:prisma/migrations/20260928120000_configuration/migration.sql:40-59`) |
| Fuente oficial | ATLAS. **BD-ATLAS: 0 precios** en `trazabilidad_real` → todo valor monetario es NULL/incompleto (BR-47) |
| Permiso hoy | `config.manage` |
| Dependencias | A01; estadísticas/valor de inventario; embarques congelan precio (BR-13) |
| Riesgos | Corregir precio vigente revalúa historia (BR-43, `atlas:docs/DESIGN.md:300`); nunca $0 (BR-47); un solo ACTIVE por (PN, fecha) |
| Consumidores | ATLAS (dashboard, stats, embarques, inventario físico), OLYMPUS (precio vigente, `oly:src/application/products.ts:47-54,116`) |
| Nueva ubicación | Catálogos → Números de parte → Precios |
| Estrategia | Igual que A01; conservar versionado append-only y `product_price_at` como contrato |
| Fase | F3 |
| Estado | Base en OLYMPUS (F1, lectura), ATLAS sigue siendo fuente |
| Aceptación | Programar futuro, cancelar futuro con motivo, corregir vigente con motivo; nunca 2 ACTIVE en la misma fecha; ATLAS valúa igual antes/después de migrar (comparar stats) |

### A03 · Editor de ruta de producto
| Campo | Valor |
|---|---|
| Ruta UI | `/admin/configuracion?tab=productos` (texto `CÓDIGO [routing_seq] [Q|NOQ] [OP|SYS|REV]`) |
| Action | `publishRoute` → `publishRouteFromText` (`atlas:src/app/admin/configuracion/actions.ts:96-136`) |
| Servicio | `atlas:src/application/product-routes.ts:44-141` (`assertCan config.manage`, idempotente, `FOR UPDATE` por producto) |
| Tabla | `product_route_version`, `product_route_step` (inmutable, trigger `product_route_step_immutable`, `…init/migration.sql:704`) |
| Fuente oficial | ATLAS; origen ERP "Routing Detail" (no conectado). El xlsx de importación perdió `Rtgcode` → 28 PN con rutas ERP mezcladas (BA§12.1) |
| Permiso hoy | `config.manage` |
| Dependencias | A04 (procesos activos obligatorios, `product-routes.ts:74-81`); cargas congelan ruta al crearse |
| Riesgos | BD-ATLAS: **2312/2312 pasos `REVIEW_REQUIRED`**; BR-48 sin regla de piso; rutas ERP múltiples (PCASTRTG) sin decidir; ARGOS lee `step_class`, `requires_quality_seal` |
| Consumidores | ATLAS (crear carga), ARGOS (panel de ruta, mapa, validación WIP del almacén) |
| Nueva ubicación | Catálogos → Rutas |
| Estrategia | Mantener en ATLAS hasta resolver PCASTRTG/BR-48; luego editor en OLYMPUS que publique versión vía ATLAS; nunca editar versión existente |
| Fase | F3 |
| Estado | Pendiente |
| Aceptación | Publicar crea versión N+1 y deja una sola `is_current`; regla 900→Calidad por defecto; cargas existentes no cambian; auditoría `PUBLISH_ROUTE` con before/after |

### A04 · Procesos
| Campo | Valor |
|---|---|
| Ruta UI | `/admin/configuracion?tab=procesos` (`page.tsx:415`) |
| Action | `createProcess`, `updateProcess`, `setProcessActive` |
| Servicio | `atlas:src/application/configuration/processes.ts:18,47,80-126` |
| Tabla | `process` (`schema.prisma:241-259`) |
| Fuente oficial | ATLAS (import); catálogo ERP `mt1350_operations.csv` no importado (BA§9). 38 operaciones sin descripción/depto (BA§8.2) |
| Permiso hoy | `config.manage` |
| Dependencias | A03; ARGOS lee `process.department` (carga por depto) y `name` |
| Riesgos | No se puede desactivar si está en una ruta vigente (`processes.ts:102-113`); ARGOS rellena nombres vacíos con su propio mapa (G13) → dos fuentes |
| Consumidores | ATLAS, ARGOS (`argos:src/atlas/department-load.ts`, `process-names.ts`) |
| Nueva ubicación | Catálogos → Procesos |
| Estrategia | F3: OLYMPUS como editor; absorber G13 como datos (no código) |
| Fase | F3 |
| Estado | Pendiente |
| Aceptación | Desactivar proceso en ruta vigente rechazado con la lista de PN; nombres de G13 migrados a `process.name` con motivo/auditoría y ARGOS deja de necesitar su mapa |

### A05 · Metas de producción
| Campo | Valor |
|---|---|
| Ruta UI | `/admin/configuracion?tab=metas` (`page.tsx:504`) |
| Action | `setTarget` |
| Servicio | `atlas:src/application/configuration/targets.ts:14-82` |
| Tabla | `production_target` (inmutable, `…configuration/migration.sql:106`) |
| Fuente oficial | ATLAS. BD-ATLAS: **0 metas** |
| Permiso hoy | `config.manage` |
| Dependencias | A01, A04, A10 (turno debe existir, `targets.ts:29-30`) |
| Riesgos | **Dos conceptos de "meta"**: ATLAS por PN/turno/proceso (BR-40, prorrateo BR-33 pendiente) vs ARGOS meta diaria por disparos de máquina (G15). Sin regla que los reconcilie |
| Consumidores | ATLAS `/admin/estadisticas` |
| Nueva ubicación | Producción → Metas |
| Estrategia | F4: un solo módulo de metas con tipo explícito (piezas por PN vs disparos por máquina); no fusionar fórmulas sin regla del usuario (BUSINESS RULE REQUIRED) |
| Fase | F4 |
| Estado | Pendiente |
| Aceptación | Meta desde hoy o futura; retiro con `quantity=null`; nunca editar filas; ATLAS stats idénticas; ARGOS meta diaria sin cambios |

### A06 · Usuarios ATLAS
| Campo | Valor |
|---|---|
| Ruta UI | `/admin/configuracion?tab=usuarios` (`page.tsx:621`) |
| Action | `createUser`, `updateUserName`, `changeUserRole`, `setUserActive`, `resetUserPassword` |
| Servicio | `atlas:src/application/configuration/users.ts:31,65,84,105,131` (revoca sesiones `:17-23`; no a uno mismo `:26-29`; contraseña 8–200 `:10`; RCV no asignable `:11-14`) |
| Tabla | `app_user` (`schema.prisma:204-217`), `session` |
| Fuente oficial | ATLAS `trazabilidad_real`. BD-ATLAS: 3 usuarios (2 activos; roles: 2 SUPERADMIN, 1 CYCLE_COUNTER) |
| Permiso hoy | `config.manage` |
| Dependencias | **ARGOS autentica contra esta tabla** (G01); OLYMPUS `external_identity` (`oly:db/migrations/001_foundation.sql:126-134`) |
| Riesgos | Cambiar formato de hash/columnas rompe ARGOS (BA§13); no hay trigger anti-DELETE en `app_user` (solo FK RESTRICT) y el 2026-12-08 se borraron perfiles (BA§7) → "nunca se borra" es regla de app, no de BD |
| Consumidores | ATLAS, ARGOS |
| Nueva ubicación | Identidad y seguridad → Usuarios |
| Estrategia | F2: OLYMPUS = maestro de identidad; enlazar `external_identity(atlas, app_user.id)`; provisionar a ATLAS por API/servicio; mantener compatibilidad de hash scrypt mientras ARGOS lea `app_user` |
| Fase | F2 |
| Estado | Base en OLYMPUS (F1), ATLAS sigue siendo fuente |
| Aceptación | Alta/rol/activo en OLYMPUS se refleja en ATLAS y ARGOS en el siguiente request; desactivar corta sesiones ATLAS y ARGOS; sin borrado; auditoría sin contraseñas |

### A07 · Roles y matriz de permisos ATLAS
| Campo | Valor |
|---|---|
| Ruta UI | — (código) |
| Servicio | `atlas:src/domain/permissions.ts:14-49` (única fuente); roles `atlas:src/domain/states.ts:5-21`; enum `Role` (`schema.prisma:17`) |
| Tabla | enum PostgreSQL `Role` (migraciones `…planner_role`, `…superadmin_role`) |
| Fuente oficial | Código ATLAS |
| Permiso hoy | cambiar = deploy de código |
| Dependencias | ARGOS usa los mismos nombres de rol (`argos:src/auth/permissions.ts:40-50`); OLYMPUS sembró el catálogo ATLAS (`oly:db/migrations/002_registry_seed.sql:51+`) |
| Riesgos | Comentarios desactualizados de SUPERADMIN (`states.ts:13-14`); PLANNER sin permisos en ATLAS (BUSINESS RULE REQUIRED); un solo rol por usuario |
| Consumidores | ATLAS, ARGOS |
| Nueva ubicación | Identidad y seguridad → Roles / Permisos |
| Estrategia | F2: catálogo y asignación en OLYMPUS; ATLAS sigue aplicando su matriz hasta que consuma decisiones de OLYMPUS (token/claims o API) |
| Fase | F2 |
| Estado | Base en OLYMPUS (F1, catálogo no aplicado), ATLAS sigue siendo fuente |
| Aceptación | Matriz efectiva simulada en OLYMPUS = `PERMISSIONS` de ATLAS para los 9 roles (prueba automática) |

### A08 · Sesiones ATLAS y freno de login
| Campo | Valor |
|---|---|
| Ruta UI | `/login`; `proxy.ts` gate optimista (`atlas:src/proxy.ts:4-19`) |
| Action | `loginAction` (`atlas:src/app/login/actions.ts`; sin commit: redirige a `homeFor`) |
| Servicio | `atlas:src/infrastructure/auth/sessions.ts` (cookie `traza_session`, HMAC `:8-19`; freno 5 fallos/5 min leído de `audit_log` `:30-57`; `last_seen` cada >5 min `:157`); expiración por turno `atlas:src/domain/shifts.ts:216-225` (8 h si no hay turnos) |
| Tabla | `session`, `audit_log` |
| Permiso hoy | público (login) |
| Riesgos | BR-01 depende de turnos ATLAS (07:30/15:30/23:30), distintos a Symphony y planeador (G16) |
| Consumidores | ATLAS |
| Nueva ubicación | Identidad y seguridad → Sesiones |
| Estrategia | F2: vista/revocación desde OLYMPUS; SSO futuro fuera de alcance hasta decidir |
| Fase | F2 |
| Estado | Pendiente |
| Aceptación | Revocar desde OLYMPUS invalida cookie ATLAS al siguiente request; eventos LOGIN_* visibles en Auditoría |

### A09 · Motivos
| Campo | Valor |
|---|---|
| Ruta UI | `/admin/configuracion?tab=motivos` (`page.tsx:721`) |
| Action | `createReason`, `updateReason`, `setReasonActive` |
| Servicio | `atlas:src/application/configuration/settings.ts:19,50,76`; resolución en piso `atlas:src/application/reasons.ts` |
| Tabla | `reason` (no-delete, `…configuration/migration.sql:78-82`) |
| Fuente oficial | ATLAS. BD-ATLAS: **0 motivos** → BR-42 provisional: texto libre |
| Permiso hoy | `config.manage` |
| Riesgos | En cuanto exista 1 motivo activo de una categoría, el texto libre se rechaza (BR-42, `DESIGN.md:299`); RCV_REJECT solo histórico |
| Consumidores | ATLAS (HOLD, retrabajo, pérdida, scrap) |
| Nueva ubicación | Catálogos → Motivos |
| Estrategia | F3: editor en OLYMPUS escribiendo vía ATLAS |
| Fase | F3 |
| Estado | Pendiente |
| Aceptación | Código único por categoría; desactivar sin borrar; motivos usados conservan id+texto |

### A10 · Turnos versionados y zona horaria
| Campo | Valor |
|---|---|
| Ruta UI | `/admin/configuracion?tab=turnos` (`page.tsx:809`, `shift-editor.tsx`) |
| Action | `scheduleShiftVersion`, `cancelShiftVersion` |
| Servicio | `atlas:src/application/configuration/settings.ts:112-191` (solo desde mañana `:139-143`; cancelar solo si no inició `:174-178`); default `atlas:src/domain/shifts.ts:20-31` |
| Tabla | `shift_schedule_version` (guard `…configuration/migration.sql:123-135`) |
| Fuente oficial | ATLAS. BD-ATLAS: **0 versiones** → aplica `DEFAULT_SHIFT_SCHEDULE` (L–V 07:30/15:30/23:30, sáb hasta 22:00, America/Mexico_City) |
| Permiso hoy | `config.manage` |
| Riesgos | **Tres definiciones de turno** sin reconciliar: ATLAS (arriba), Symphony 23/7/15 (`argos:src/symphony/shifts.ts:11-15`), planeador 06:30/14:30/22:30 (`argos:src/planner/calendar.ts:3-6,48`) |
| Consumidores | ATLAS (expiración de sesión BR-01, metas, stats) |
| Nueva ubicación | Producción → Turnos |
| Estrategia | F4: catálogo único de calendarios con "uso" (sesión, reporte Symphony, planeación); no unificar valores sin regla del usuario |
| Fase | F4 |
| Estado | Pendiente |
| Aceptación | Versión futura programable/cancelable; histórico no cambia; cada consumidor declara qué calendario usa |

### A11 · Parámetros de impresión Zebra
| Campo | Valor |
|---|---|
| Ruta UI | `/admin/configuracion?tab=parametros` (`page.tsx:893-946`) |
| Action | `setPrintingConfig` (`actions.ts:138-151`) |
| Servicio | `atlas:src/application/configuration/settings.ts:193-216`; esquema/default `atlas:src/infrastructure/config/system-config.ts:18-38`; envío TCP 9100, timeout 5 s `atlas:src/infrastructure/printing/network-printer.ts:4-25` |
| Tabla | `system_config` llave `printing` (BD-ATLAS: llave **ausente** → default BROWSER) |
| Permiso hoy | `config.manage` |
| Riesgos | IP de la Zebra pendiente de IT; `/tickets/[code]` aún usa navegador (handoff-atlas 2026-12-10) |
| Consumidores | ATLAS (`/tickets/*`, `GET /api/tickets/[code]/zpl`) |
| Nueva ubicación | Tecnología → Dispositivos / Impresoras |
| Estrategia | F7: inventario de impresoras en OLYMPUS; ATLAS lee su config (API) |
| Fase | F7 |
| Estado | Pendiente |
| Aceptación | NETWORK_ZPL exige host; prueba de conexión TCP sin imprimir; auditoría SET_PRINTING |

### A12 · Importación del catálogo real
| Campo | Valor |
|---|---|
| Ruta UI | — CLI `pnpm catalog:import <xlsx> [--apply] [--report]` (`atlas:package.json:22`) |
| Servicio | `atlas:src/application/catalog-import/{source,analyze,plan,run}.ts`; rechazos B6 `run.ts:42-56` |
| Tabla | `product`, `process`, `product_route_*`, `catalog_import` (inmutable), `system_config.dataMode` |
| Fuente oficial | `atlas:data/source/bd_inicial_trazabilidad.xlsx` (sha256 en `data/source/README.md`) |
| Permiso hoy | acceso a shell + `DATA_MODE=REAL` |
| Riesgos | Ya aplicado 1 vez (BD-ATLAS `catalog_import`=1); solo rellena nulos; perdió `Rtgcode` |
| Consumidores | — |
| Nueva ubicación | Catálogos → Importaciones |
| Estrategia | F3: UI de dry-run/aplicar en OLYMPUS reutilizando el caso de uso de ATLAS; agregar fuente ERP (`Routing Detail`, `mt1350_operations.csv`) solo con reglas aprobadas |
| Fase | F3 |
| Estado | Pendiente |
| Aceptación | Dry-run muestra el mismo plan que el CLI; segunda corrida = plan vacío; reporte guardado |

### A13 · Alta de usuario por CLI
| Campo | Valor |
|---|---|
| Ruta UI | — `pnpm user:create <usuario> "<Nombre>" <ROL>` (`atlas:scripts/create-user.ts`) |
| Tabla | `app_user`, `audit_log CREATE_USER` |
| Riesgos | Puente para BD vacía; deja de ser necesario si OLYMPUS provisiona |
| Nueva ubicación | Identidad y seguridad → Usuarios (bootstrap) |
| Estrategia | F2: conservar como "break-glass" documentado |
| Fase | F2 |
| Estado | Pendiente |
| Aceptación | Documentado y auditado; no se usa en operación normal |

### A14 · Modo de datos MOCK/REAL
| Campo | Valor |
|---|---|
| Fuente | env `DATA_MODE` + `system_config.dataMode` (BD-ATLAS: `"REAL"`); banner `atlas:src/ui/data-mode-banner.tsx`; `/api/health` lo devuelve |
| Riesgos | `.env` del worktree apunta a la BD demo; un reinicio sin variables vuelve a MOCK (BA§10) |
| Nueva ubicación | Tecnología → Aplicaciones (entorno) |
| Estrategia | F7: OLYMPUS muestra y alerta el modo de cada app (health) |
| Fase | F7 |
| Estado | Pendiente |
| Aceptación | OLYMPUS marca en rojo si ATLAS producción responde MOCK |

### A15 · Ubicaciones de inventario físico
| Campo | Valor |
|---|---|
| Ruta UI | `/admin/inventario-fisico` (`atlas:src/app/admin/inventario-fisico/campaign-forms.tsx:5,106`) |
| Action | `upsertLocationAction` (`atlas:src/app/actions/inventory.ts:63`) |
| Servicio | `atlas:src/application/inventory.ts:107-136` (`assertCampaignAdmin` = ADMIN/SUPERADMIN, `atlas:src/domain/inventory/access.ts:87-90`) |
| Tabla | `inventory_location` (BD-ATLAS: 0) |
| Riesgos | **No** son ubicaciones físicas de las cargas (DG-03); el almacén por rack vive en ARGOS (G05) → dos modelos de "ubicación" |
| Consumidores | ATLAS inventario físico |
| Nueva ubicación | Trazabilidad → Ubicaciones |
| Estrategia | F6: catálogo único de ubicaciones con tipo (inventario físico / rack FG / área del plano) solo tras regla del usuario |
| Fase | F6 |
| Estado | Pendiente |
| Aceptación | Upsert por código, auditado; sin borrado |

### A16 · Campañas de inventario físico (gestión)
| Campo | Valor |
|---|---|
| Ruta UI | `/admin/inventario-fisico/[id]` |
| Action | `createCampaign`, `add/removeCampaignLocation`, `assign/unassignUser`, `advanceCampaign` (`atlas:src/app/actions/inventory.ts:45-61`) |
| Servicio | `atlas:src/application/inventory.ts:138-420` |
| Tabla | `inventory_campaign*`, `inventory_assignment`, `inventory_snapshot_line`, `inventory_count`, `inventory_resolution` (guards en `…inventory_campaigns/migration.sql:214-297`) |
| Reglas | BR-15, BR-29, BR-30; quien cuenta no audita/valida |
| Nueva ubicación | Trazabilidad → Inventario físico (enlace) |
| Estrategia | Permanece operativo en ATLAS; OLYMPUS solo asigna personas (identidad) y monitorea |
| Fase | F6 |
| Estado | Pendiente |
| Aceptación | Asignaciones hechas en OLYMPUS respetan la segregación (contador ≠ auditor/validador) |

### A17 · Shop orders
| Campo | Valor |
|---|---|
| Ruta UI | Ninguna de administración; se crea al vuelo en `/tickets/nuevo` |
| Servicio | `INSERT … ON CONFLICT DO NOTHING` con `source='MANUAL'` (`atlas:src/application/create-load.ts:62-72`); puerto sin implementar `ExternalShopOrderSource` (`atlas:src/application/ports.ts:13-22`) |
| Tabla | `shop_order` (BD-ATLAS: 2) |
| Fuente oficial | Debería ser ERP; hoy captura manual. ARGOS tiene sus propias SO en `planner_order.shop_order` (desde ERP Schedule) |
| Riesgos | Dos registros de SO sin enlace (ATLAS manual vs ARGOS ERP); BR-10 permite SO con varios PN |
| Nueva ubicación | Trazabilidad → Shop orders |
| Estrategia | F6/F7: implementar fuente ERP (archivo) en OLYMPUS y exponerla a ATLAS vía el puerto |
| Fase | F6 |
| Estado | Pendiente |
| Aceptación | SO capturada en ATLAS valida contra catálogo ERP (aviso, no bloqueo, hasta regla) |

### A18 · Corrección de PN de una carga
| Campo | Valor |
|---|---|
| Ruta UI | `/admin/cargas/[code]` (`atlas:src/ui/load-actions.tsx:10`) |
| Action | `correctPnAction` (`atlas:src/app/actions/operations.ts:54`) |
| Servicio | `atlas:src/application/load-operations.ts:238+`; dominio `CORRECT_PART_NUMBER` (`atlas:src/domain/load/commands.ts:780`) |
| Permiso hoy | `pn.correct` = ADMIN, SUPERADMIN |
| Reglas | BR-11: ruta congelada no cambia; permitido con HOLD |
| Nueva ubicación | Trazabilidad (enlace a ATLAS) |
| Estrategia | Permanece en ATLAS (operación sobre carga); OLYMPUS solo gobierna el permiso |
| Fase | F6 |
| Estado | Pendiente |
| Aceptación | Permiso asignado en OLYMPUS habilita/deshabilita el botón en ATLAS |

### A19 · Intervenciones administrativas sobre cargas
| Campo | Valor |
|---|---|
| Ruta UI | `/admin/cargas/[code]`, `/piso/carga/[code]` |
| Action | `loadCommandAction` (`atlas:src/app/piso/actions.ts:12`), `reworkAction` |
| Servicio | `RESOLVE_INCREASE` (`commands.ts:483`), `START_REWORK` (`:746`, `administrative` si ADMIN/SUPERADMIN), `RELEASE_HOLD` (`:634`), `RESOLVE_HOLD_TO_SCRAP` (`:714`) |
| Permiso hoy | `quantity.resolveIncrease`, `rework.start`, `hold.release`, `hold.resolveToScrap` |
| Estrategia | Permanecen en ATLAS; OLYMPUS gobierna roles |
| Fase | F6 |
| Estado | Pendiente |
| Aceptación | Igual que A18 |

### A20 · Auditoría ATLAS
| Campo | Valor |
|---|---|
| Ruta UI | pie de cada pestaña de Configuración (`page.tsx:40-48,84`), timeline de carga |
| Tabla | `audit_log` (inmutable `…init/migration.sql:694`), `load_event` (`:692`) |
| Riesgos | Sin cadena hash (OLYMPUS sí la tiene, `oly:db/migrations/001_foundation.sql:152-175`); ARGOS **no tiene** auditoría por usuario en `warehouse_box`, `planner_order` ni layout (ver G04, G05, G07) |
| Nueva ubicación | Auditoría → Eventos de aplicaciones |
| Estrategia | F6: ingesta de solo lectura de `audit_log` a OLYMPUS (sin modificar origen) |
| Fase | F6 |
| Estado | Pendiente |
| Aceptación | Cada fila de `audit_log` aparece una vez (idempotente por id) con app=atlas |

### A21 · Salud y registro
| Campo | Valor |
|---|---|
| Endpoint | `GET /api/health` → `{status, db, dataMode}`, 503 si BD caída (`atlas:src/app/api/health/route.ts`) |
| OLYMPUS | registro `application` con `health_url` (`oly:db/migrations/002_registry_seed.sql:10-13`) |
| Estrategia | F7: monitoreo periódico |
| Fase | F7 |
| Estado | Base en OLYMPUS (F1), ATLAS sigue siendo fuente |
| Aceptación | OLYMPUS muestra estado y `dataMode` de ATLAS |

---

## Detalle — ARGOS

### G01 · Login ARGOS con usuarios de ATLAS
| Campo | Valor |
|---|---|
| Ruta UI | `/entrar` (`argos:src/app/entrar/page.tsx`, `actions.ts`) |
| Servicio | `argos:src/auth/session.ts:37-72` (lee `app_user` de ATLAS; sesión 12 h `:16`; freno 5 fallos en 5 min en `argos_login_failure` `:17-18,40-46`); `validate` relee rol/activo de ATLAS en cada request `:74-91`; hash compatible `argos:src/auth/password.ts:13-20` |
| Tabla | ARGOS `argos_session`, `argos_login_failure` (`argos:db/migrations/014_argos_session.sql`); ATLAS `app_user` (lectura) |
| Fuente oficial | Usuarios: ATLAS. Sesiones: ARGOS |
| Permiso hoy | público |
| Dependencias | `ATLAS_DATABASE_URL` (pool max 3, read-only, `argos:src/atlas/db.ts:11-19`) |
| Riesgos | Conexión con **rol dueño `trazabilidad`** (verificado en `argos:.env`, sin password); no existe `irl_reader` (BD-ATLAS `pg_roles`); si ATLAS cae, nadie puede capturar en ARGOS |
| Consumidores | ARGOS |
| Nueva ubicación | Identidad y seguridad → Usuarios / Sesiones |
| Estrategia | F2: ARGOS autentica contra OLYMPUS (API) en vez de leer `app_user`; mientras tanto, rol de BD solo lectura |
| Fase | F2 |
| Estado | Pendiente |
| Aceptación | Desactivar en OLYMPUS bloquea ARGOS en el siguiente request; ARGOS ya no requiere credenciales de BD de ATLAS para login |

### G02 · Matriz de permisos ARGOS y `NAV_TABS`
| Campo | Valor |
|---|---|
| Servicio | `argos:src/auth/permissions.ts:7-14` (`warehouse.edit`, `planner.edit`, `layout.edit`, `attendance.view`), `NAV_TABS :21-25`; `requirePage` `argos:src/auth/gate.ts:7-12`; `denied()` en APIs `session.ts:110-117` |
| Fuente oficial | Código ARGOS; roles = enum ATLAS |
| Riesgos | Ver pestaña ≠ permiso (ADMIN abre `/editor` por URL); roles de ATLAS compartidos sin dueño único |
| Consumidores | ARGOS |
| Nueva ubicación | Identidad y seguridad → Permisos |
| Estrategia | F2: catálogo ya sembrado en OLYMPUS (`002_registry_seed.sql:87-90`); asignación desde OLYMPUS |
| Fase | F2 |
| Estado | Base en OLYMPUS (F1, catálogo no aplicado), ARGOS sigue siendo fuente |
| Aceptación | Simulación de OLYMPUS coincide con `can()` de ARGOS para los 9 roles |

### G03 · Modo consulta pública y login-first
| Campo | Valor |
|---|---|
| Servicio | `argos:src/proxy.ts:13-36` (redirige a `/entrar` toda carga "desde afuera"; solo ruteo); `argos:src/app/entrar/consulta/route.ts` (consulta sin usuario) |
| Riesgos | Lecturas sin login: `GET /api/warehouse`, `/api/export`, `/api/warehouse/export`, `/api/planner/export`, `/api/eficiencia`, `GET /api/layout` (verificado: sin `denied()`); la política "consulta libre" no está en una config |
| Nueva ubicación | Identidad y seguridad → Políticas de acceso por app |
| Estrategia | F2: política "lectura anónima permitida" como dato administrado en OLYMPUS |
| Fase | F2 |
| Estado | Pendiente |
| Aceptación | Lista de endpoints públicos documentada y aprobada por el usuario |

### G04 · Editor del plano de planta
| Campo | Valor |
|---|---|
| Ruta UI | `/editor` (`argos:src/app/editor/page.tsx:13` `requirePage(layout.edit)`) |
| Endpoint | `GET/POST /api/layout` (`argos:src/app/api/layout/route.ts:19-45`) |
| Servicio | `argos:src/editor/layout.ts` (`isLayout`), `argos:src/plant-map/official-layout.ts` |
| Entidad | **Archivo** `argos:data/plant-layout.json` + versiones `data/layout-history/` (41 archivos, **gitignored**); piezas `public/editor/pieces/manifest.json` |
| Permiso hoy | `layout.edit` = ADMIN, SUPERADMIN |
| Dependencias | Mapa, racks del almacén (`racksFromLayout`, `argos:src/app/api/warehouse/route.ts:24-26`), overlay de Eficiencia por mesa |
| Riesgos | Sin actor en el historial; `plant-layout.json` con cambios **sin commit**; comentario de `route.ts:10-11` dice "anyone can save" (obsoleto: sí exige permiso); un plano roto desplaza racks del almacén |
| Consumidores | ARGOS (mapa, almacén, acabado) |
| Nueva ubicación | Planta → Plano |
| Estrategia | F5: mover el layout a BD de OLYMPUS versionada (autor, motivo), ARGOS lo lee por API; importar `plant-layout.json` actual como versión 1 |
| Fase | F5 |
| Estado | Pendiente |
| Aceptación | Guardar crea versión con autor; ARGOS dibuja idéntico (comparación de render); racks del almacén no cambian |

### G05 · Captura del almacén FG/WIP
| Campo | Valor |
|---|---|
| Ruta UI | `/almacen` (`requirePage(warehouse.edit)`, `argos:src/app/almacen/page.tsx:21`) |
| Endpoint | `GET/POST/PATCH/DELETE /api/warehouse` (`argos:src/app/api/warehouse/route.ts:17,61,71,84`), `GET /api/warehouse/export` |
| Servicio | `argos:src/warehouse/{store,validate,racks}.ts` (pos. 1–30, 6 cajas/pos, `validate.ts:72-136`) |
| Tabla | ARGOS `warehouse_box` (migr. 004–007, 012) |
| Fuente oficial | Captura manual ("si el almacén dice que ahí están, ahí están", BG§8) |
| Permiso hoy | `warehouse.edit` = WAREHOUSE, ADMIN, SUPERADMIN |
| Dependencias | Plano (G04), rutas ATLAS (paso WIP válido) |
| Riesgos | **Sin columna de usuario** en `warehouse_box` (grep migraciones); modelo paralelo al `inventory_state=WAREHOUSE` de ATLAS sin conciliación |
| Nueva ubicación | Trazabilidad → Almacén FG (enlace) |
| Estrategia | Permanece operativo en ARGOS; OLYMPUS administra racks (vía plano) y permisos; agregar actor (cambio en ARGOS, fuera de esta auditoría) |
| Fase | F6 |
| Estado | Pendiente |
| Aceptación | Cada alta/corrección/baja registra usuario OLYMPUS |

### G06 · Planeador: importación ERP
| Campo | Valor |
|---|---|
| Ruta UI | `/planeador` (`import-panel.tsx`) |
| Endpoint | `POST /api/planner/import` (`argos:src/app/api/planner/import/route.ts:33-90`, preview/apply) |
| Servicio | `argos:src/planner/erp-schedule.ts` (ops `42H{ton}{nn}` → DCM, `:77-79`), `erp-inventory.ts` (PERP1001), `erp-reconcile.ts`, `store.ts:385 applyErpImport` |
| Tabla | `planner_order`, `planner_inventory`, `planner_import` (`imported_by` texto) |
| Fuente oficial | ERP (archivos .xlsx subidos a mano) |
| Permiso hoy | `planner.edit` |
| Riesgos | Aplicar dispara auto-plan inmediato (`route.ts:81`); solo .xlsx; ERP cerrado → órdenes se quitan |
| Nueva ubicación | Producción → Planeación (importaciones) |
| Estrategia | F6: OLYMPUS registra archivos ERP recibidos (bitácora, hash); planeación sigue en ARGOS |
| Fase | F6 |
| Estado | Pendiente |
| Aceptación | Mismo preview para el mismo par de archivos; bitácora con usuario y hash |

### G07 · Planeador: órdenes y programación
| Campo | Valor |
|---|---|
| Endpoint | `POST/PATCH/DELETE /api/planner/orders`, `POST arrange`, `auto`, `lock`, `snapshot` (todos `denied(planner.edit)`) |
| Servicio | `argos:src/planner/store.ts:137-373`, `auto-plan.ts`, `calendar.ts` (22.5 h/día `:48`) |
| Tabla | `planner_order` (sin actor), `planner_snapshot` |
| Reglas | Prioridad StartDate ERP; mismo molde ≤14 días; candado; split (BG§8) |
| Riesgos | Sin auditoría por usuario; reglas codificadas |
| Nueva ubicación | Producción → Planeación (enlace) |
| Estrategia | Permanece en ARGOS; parámetros (horas efectivas, ventana 14 d) a config de OLYMPUS solo con aprobación |
| Fase | F6 |
| Estado | Pendiente |
| Aceptación | Parámetros leídos de OLYMPUS producen el mismo plan que hoy (prueba de regresión) |

### G08 · Moldes: cavidades y tiros/h
| Campo | Valor |
|---|---|
| Endpoint | `PUT/DELETE /api/planner/molds` (`argos:src/app/api/planner/molds/route.ts:21,61`), `POST /api/planner/sync` (Symphony) |
| Servicio | `argos:src/planner/store.ts:24-135`, `excel.ts`, `symphony.ts:31-52`; CLI `planner:import` (`argos:scripts/planner-import.mts:1-30`, default `Downloads/Db personal.xlsm`, hoja `Sheet1`) |
| Tabla | `planner_mold` (`source` excel/symphony/manual; manual nunca se sobrescribe), `planner_machine_rate` |
| Fuente oficial | Excel "Db personal.xlsm" + Symphony (molde montado) + manual. 22 moldes sin cavidades (memoria `cavities-per-die`, NO VERIFICADO en BD de ARGOS) |
| Riesgos | Tres fuentes para el mismo dato; ERP rate pendiente de decidir (BG§8) |
| Consumidores | Planeador, piezas = disparos × cavidades (`argos:src/symphony/pieces-server.ts`, sin commit) |
| Nueva ubicación | Planta → Moldes |
| Estrategia | F5: catálogo de moldes en OLYMPUS con fuente por campo; ARGOS lee |
| Fase | F5 |
| Estado | Pendiente |
| Aceptación | Prioridad de fuente idéntica a hoy (manual > medida por máquina > default) |

### G09 · Máquinas permitidas por molde y cambio de molde
| Campo | Valor |
|---|---|
| Endpoint | `POST /api/planner/machines` |
| Servicio | `argos:src/planner/store.ts:508-568` |
| Tabla | `planner_mold_machine`, `planner_machine_setting` (`changeover_hours`) |
| Riesgos | Las vistas en Symphony no se pueden quitar (doc del route) |
| Nueva ubicación | Planta → Máquinas |
| Fase | F5 |
| Estado | Pendiente |
| Estrategia / Aceptación | Igual que G08 |

### G10 · Catálogo de máquinas DCM
| Campo | Valor |
|---|---|
| Servicio | `argos:src/plant-map/machine-names.ts:1-25` (slot → nombre → serial Symphony), `argos:src/planner/machines.ts` (+DCM 47) |
| Entidad | Código (no hay tabla de máquinas en ATLAS ni ARGOS) |
| Identificadores | Symphony `ser` (≠ nombre en DCM 3/4/25/35/39/54), nombre "DCM nn", ERP `42H{ton}{nn}` |
| Riesgos | DCM 32/33/36 sin Symphony; "DCM 51" duplicado en Symphony; cambio = deploy |
| Nueva ubicación | Planta → Máquinas |
| Estrategia | F5: tabla de máquinas en OLYMPUS con los tres identificadores |
| Fase | F5 |
| Estado | Pendiente |
| Aceptación | Mapa y planeador idénticos leyendo de OLYMPUS |

### G11 · Rutas ERP múltiples
| Campo | Valor |
|---|---|
| Servicio | CLI `routings:import` (`argos:scripts/routings-import.mts`, JSZip, default `Downloads/Routing Detail.XLSX`) → `argos:data/erp-routings.json`; lector `argos:src/atlas/routings-file.ts` |
| Riesgos | Parche de ARGOS sobre dato malo de ATLAS (BA§12.1); PCASTRTG sin significado decidido |
| Nueva ubicación | Catálogos → Rutas |
| Estrategia | F3: resolver en el catálogo maestro (A03) con `Rtgcode`; retirar el JSON |
| Fase | F3 |
| Estado | Pendiente |
| Aceptación | 28 PN muestran rutas separadas desde el catálogo, sin JSON |

### G12 · Lugar de cada paso en el plano
| Campo | Valor |
|---|---|
| Servicio | `argos:src/plant-map/route-places.ts:1-15` (código; solo reglas confirmadas) |
| Nueva ubicación | Planta → Plano (asignación proceso→área) |
| Fase | F5 |
| Estado | Pendiente |
| Estrategia / Aceptación | Tabla proceso→área en OLYMPUS; "pendiente" se conserva para no confirmados |

### G13 · Nombres de proceso dados por planta
| Campo | Valor |
|---|---|
| Servicio | `argos:src/atlas/process-names.ts:1-12` (sin commit; 42TR000 "Trim", 42CM000 "Melting"; ATLAS gana si tiene nombre) |
| Nueva ubicación | Catálogos → Procesos |
| Fase | F3 |
| Estado | Pendiente |
| Estrategia / Aceptación | Ver A04 |

### G14 · Asistencia (Tress)
| Campo | Valor |
|---|---|
| Ruta UI | `/asistencia` (`requirePage(attendance.view)`, `argos:src/app/asistencia/page.tsx:24`); `GET /api/attendance/export` (`denied(attendance.view)`) |
| Servicio | **Sin commit (2026-12-10):** CLI `pnpm attendance:import <XLS> [--fecha]` (`argos:scripts/attendance-import.mts`), `argos:src/attendance/{store,tress-xls,tress}.ts` |
| Tabla | `attendance_import`, `attendance_row`, `attendance_department` (seed con nombres aceptados por el usuario) (`argos:db/migrations/016_attendance.sql`) — si está aplicada: NO VERIFICADO (no se consultó la BD de ARGOS) |
| Fuente oficial | Tress (reporte "Asistencia Diaria" .XLS); conexión directa pendiente de IT |
| Permiso hoy | `attendance.view` = ADMIN, SUPERADMIN; pestaña solo SUPERADMIN |
| Riesgos | Dato personal; reglas de asistencia pendientes (BG§8); contradice BG§4E/§6 ("simulada") |
| Nueva ubicación | Producción → Personal (no existe grupo "Personal" en la nav; propuesta) |
| Estrategia | F6: OLYMPUS administra acceso y la conexión Tress (F7); la vista sigue en ARGOS |
| Fase | F6 |
| Estado | Pendiente |
| Aceptación | Solo roles autorizados ven/exportan; cada import con usuario y hash |

### G15 · Meta diaria de planta (disparos)
| Campo | Valor |
|---|---|
| Servicio | `argos:src/symphony/production.ts`; colector guarda estándar diario |
| Tabla | `machine_day_standard` (`argos:db/migrations/002_daily_target.sql:5`) |
| Regla | Σ std/h × 24 de máquinas corriendo; semana lun–sáb (BG§8) |
| Riesgos | Ver A05 (dos metas) |
| Nueva ubicación | Producción → Metas |
| Fase | F4 |
| Estado | Pendiente |
| Estrategia / Aceptación | Conservar como "meta de disparos" calculada; no editable salvo regla |

### G16 · Turnos Symphony y calendario del planeador
| Campo | Valor |
|---|---|
| Servicio | `argos:src/symphony/shifts.ts:5-15` (23/7/15, copia de Symphony), `argos:src/planner/calendar.ts:3-62` (06:30/14:30/22:30, 22.5 h) |
| Riesgos | Ver A10 |
| Nueva ubicación | Producción → Turnos |
| Fase | F4 |
| Estado | Pendiente |
| Estrategia / Aceptación | Ver A10 |

### G17 · Umbrales de "Atención operativa"
| Campo | Valor |
|---|---|
| Servicio | `argos:src/alerts/rules.ts:1-30` (scrap ≥20 % con ≥20 disparos; paro 22/71 min; Wilson z=1.96) |
| Nueva ubicación | Producción → Alertas (insights en IA) |
| Fase | F4 |
| Estado | Pendiente |
| Estrategia / Aceptación | Parámetros a config versionada en OLYMPUS; mismos avisos con mismos datos |

### G18 · Configuración de integraciones
| Campo | Valor |
|---|---|
| Entidad | `argos:.env`: `ATLAS_DATABASE_URL`, `IRL_DATABASE_URL`, `SYMPHONY_URL`, `EFICIENCIA_URL`, `EFICIENCIA_PUBLIC_URL` (ver `INTEGRATIONS.md`) |
| Riesgos | Ambas BD con rol dueño `trazabilidad`; sin rotación ni registro |
| Nueva ubicación | Tecnología → Integraciones |
| Fase | F7 |
| Estado | Pendiente |
| Estrategia / Aceptación | Registro de integraciones en OLYMPUS (sin secretos en claro); ARGOS sigue con `.env` hasta F7 |

### G19 · Colector Symphony
| Campo | Valor |
|---|---|
| Servicio | `argos:scripts/collector.mts:30-36` (60 s / 5 min / 60 min, 31 días); salud en `collector_status` |
| Riesgos | Se cae con WSL; sin supervisor (BG§9) |
| Nueva ubicación | Tecnología → Procesos en segundo plano |
| Fase | F7 |
| Estado | Pendiente |
| Estrategia / Aceptación | OLYMPUS lee `collector_status` y alerta si >3 min sin ciclo |

### G20 · Scripts de mantenimiento
| Campo | Valor |
|---|---|
| Servicio | `backfill`, `recover:hours`, `audit:metrics` (`argos:package.json` scripts) |
| Nueva ubicación | Tecnología → Tareas |
| Fase | F7 |
| Estado | Pendiente |
| Estrategia / Aceptación | Solo bitácora/lanzamiento controlado; nunca escritura a fuentes externas |

---

## Reglas de negocio que deben preservarse

| Regla | Qué exige | Dónde se aplica (cita) |
|---|---|---|
| Validaciones del Cycle Counter (BR-07, BR-23) | Confirmar/cambiar/cancelar/HOLD; solo en paso en producción sin sello CC previo; baja = pérdida (no sella); 0 exige motivo y deja DEPLETED; alza = solicitud que bloquea | `atlas:src/domain/load/commands.ts:156-171,376-465` |
| Carga operable | No cerrada/DEPLETED, sin HOLD abierto, sin aumento pendiente | `commands.ts:112-154` |
| Aumento de cantidad (BR-17) | Solo ADMIN/SUPERADMIN resuelve, con nota; discrepancia vigente | `commands.ts:483-527`; trigger `discrepancy_guard` (`…init/migration.sql:730-745`) |
| Sello de Calidad en último paso productivo (BR-05 rev., BR-18) | Solo en paso con `requires_quality_seal`; por defecto `routing_seq = 900` (hoy `42SH000` SHIP (FINISH)); exige sello CC antes; no duplicado; el 900 no es obligatorio en toda ruta | `commands.ts:529-568`; `atlas:src/application/product-routes.ts:29-38`; triggers `seal_rules`, `step_completion_rules` (`…init/migration.sql:750-797`) |
| `42SH000` ≠ embarque (BR-16) | SHIP (FINISH) es el último paso de ruta; almacén es etapa posterior | `atlas:docs/DESIGN.md:272` |
| Movimiento (BR-22) | Montacargas solo mueve; requiere paso COMPLETED; sin pasos → PRE_WAREHOUSE | `commands.ts:570-612` |
| Entrada a almacén (BR-19 pendiente, BR-26) | Solo desde PRE_WAREHOUSE y operable; devolución pasa HOLD → disposición → pre-almacén → almacén; no hay excepción adicional sin 900 (provisional) | `commands.ts:665-679`, `:906`; `DESIGN.md:291` |
| HOLD (BR-06, BR-06c) | Poner: CC/Calidad/Admin con motivo; liberar: Calidad/Admin con comentario; HOLD de devolución solo se resuelve por disposición; con HOLD solo ver/liberar/otro HOLD | `commands.ts:614-663`; `permissions.ts:33-34`; trigger `hold_guard` (`…init/migration.sql:708-726`) |
| Retrabajo (BR-04, BR-04b, BR-28) | Regresa a proceso X y repite; originales SKIPPED; parcial = carga hija `-R1`; uno abierto y nunca con HOLD | `commands.ts:270-325,746`; `atlas:src/domain/load/multi.ts:187+`; trigger `rework_guard` |
| Ruta congelada por carga | Copia al crear; pasos terminados inmutables; no se borran; corrección de PN no la cambia (BR-11) | `atlas:src/domain/load/create.ts:46-71`; `step_completion_rules` (`…init/migration.sql:775-801`) |
| Crear carga (BR-08, OLY-013) | Solo CC/SUPERADMIN; ruta ≥1 paso, cantidad >0, SO obligatoria. **Desde 2026-12-09 (sin commit) ya no bloquea** por pasos SYSTEM/REVIEW_REQUIRED (ex-BR-48), proceso inactivo, >50 pasos ni PN inactivo | `create.ts:46-80`; `DESIGN.md:275,301` |
| Shop order (BR-10) | No atada a PN; diferencia → evento `SHOP_ORDER_PN_DIFFERS` | `atlas:src/application/create-load.ts:62-77` |
| Enlace (BR-02/03/20/25) | Mismo PN, proceso, validación y ruta restante; ambos en producción; sin HOLD/discrepancia/retrabajo; B conserva ID con `-mN` | `multi.ts:50-70` |
| Impresión (BR-27) | Alcance por rol; reimpresión con motivo; 1–10 copias | `commands.ts:219-245,681-702` |
| Embarques/devoluciones (BR-13/14/24) | Parcial; precio congelado al cerrar; FOB no reabre; devuelto ≤ embarcado | triggers `shipment_guard`, `customer_return_insert_rules` (`…phase5…/migration.sql:91-165`) |
| Inventario físico (BR-15/29/30) | Solo verifica; ciego; duplicados no se suman; contador ≠ auditor | `atlas:src/domain/inventory/access.ts`; guards `…inventory_campaigns/migration.sql:214-297` |
| Configuración (BR-36…41, BR-43) | Precios versionados; cambio de rol cierra sesiones y `actor_role`; baja lógica; proceso en ruta vigente no se desactiva; meta más específica; turnos solo a futuro; no cambiar rol propio | ver A02, A04–A06, A10 |
| Datos (BR-46, BR-47, B6) | REVIEW ≠ inactivo; precio NULL ≠ $0; nunca mezclar MOCK/REAL | `DESIGN.md:281-284`; `run.ts:42-56` |
| Append-only | `load_event`, `audit_log`, `seal`, `scrap_record`, `load_lineage`, `product_route_step`, `production_target`, `catalog_import`; TRUNCATE bloqueado | `…init/migration.sql:685-704`; `…hardening/migration.sql:7-25` |
| ARGOS: espejos de ATLAS | `displayStatus` (HOLD > BLOCKED > REWORK > WAITING > OK), `-m{revision}`, "viva" = no DEPLETED/CLOSED | `argos:src/atlas/status.ts`; `argos:src/atlas/plant-query.ts:8` |
| ARGOS: almacén | kind/rack/lado obligatorios; pos. 1–30; 6 cajas/pos; fechas no futuras; paso WIP de la ruta ATLAS | `argos:src/warehouse/validate.ts:72-136` |
| ARGOS: planeador | 22.5 h/día; lun 06:30→dom 06:30; candado; manual nunca sobrescrito por import | `argos:src/planner/calendar.ts:3-62`; `argos:db/migrations/008_planner.sql:14` |
| ARGOS: Eficiencia | Solo lo que entrega la copia de IT; tope 100 % | BG§4B, BG§8 |
| Política general | No inventar reglas (BUSINESS RULE REQUIRED); DATA GAP nombrando el campo | `atlas:src/domain/permissions.ts:8-10`; BG§1 |

## Autenticación y permisos actuales

### ATLAS
| Aspecto | Hecho | Cita |
|---|---|---|
| Login | Usuario+contraseña (zod) → `login()`; hash ficticio para usuarios inexistentes; freno 5 fallos consecutivos <5 min → 5 min, leído de `audit_log` | `atlas:src/infrastructure/auth/sessions.ts:30-90` |
| Contraseña | `scrypt$N$r$p$saltB64$hashB64`, NFKC, keylen 32 | `atlas:src/infrastructure/auth/password.ts:12-19` |
| Sesión | Cookie `traza_session`; BD guarda HMAC-SHA256 (`SESSION_SECRET` ≥32); vence al fin de turno (8 h sin turnos); `last_seen` >5 min | `sessions.ts:8-19,157`; `atlas:src/domain/shifts.ts:216-225` |
| Gate | `proxy.ts` solo redirige sin cookie; `requireUser` / `requirePermission` → `homeFor?denied=1` | `atlas:src/proxy.ts:4-19`; `atlas:src/app/lib/session.ts:20-36` |
| Roles (enum) | ADMIN, ADMIN_READONLY, CYCLE_COUNTER, QUALITY, FORKLIFT, WAREHOUSE, RCV (legado, no asignable), PLANNER (sin permisos en ATLAS), SUPERADMIN | `atlas:src/domain/states.ts:5-21` |
| Matriz | 23 acciones; SUPERADMIN en todas; ADMIN_READONLY solo `load.view`, `admin.view`, `stats.view`; `config.manage` = ADMIN, SUPERADMIN | `atlas:src/domain/permissions.ts:14-49` |
| Autoridad admin extra | `hasAdminAuthority` (ADMIN/SUPERADMIN) para campañas y retrabajo administrativo | `permissions.ts:85-87` |

### ARGOS
| Aspecto | Hecho | Cita |
|---|---|---|
| Modo consulta pública | Ver no requiere login (mapa, producción, historial, estadísticas, planeador-ver, acabado, exports); escrituras y asistencia sí | `argos:src/auth/permissions.ts:1-6`; `argos:src/app/entrar/consulta/route.ts` |
| Login-first | `proxy.ts` manda a `/entrar` toda carga externa, con o sin sesión; no valida sesión | `argos:src/proxy.ts:3-36` |
| Login contra ATLAS | SELECT `app_user` (read-only, pool 3); valida hash scrypt compatible; inactivo = inválido | `argos:src/auth/session.ts:37-58`; `argos:src/atlas/db.ts:11-19` |
| Sesión | Propia: `argos_session` (sha256 del token), 12 h; freno: ≥5 fallos en los últimos 5 min en `argos_login_failure` | `session.ts:16-18,40-66` |
| Rol vigente | Rol y `active` releídos de ATLAS en cada request | `session.ts:74-91` |
| Matriz | `warehouse.edit` WAREHOUSE/ADMIN/SUPERADMIN · `planner.edit` PLANNER/ADMIN/SUPERADMIN · `layout.edit` ADMIN/SUPERADMIN · `attendance.view` ADMIN/SUPERADMIN | `argos:src/auth/permissions.ts:7-14` |
| Pestañas | `/almacen` WAREHOUSE+SUPERADMIN; `/editor` y `/asistencia` solo SUPERADMIN (ver ≠ permiso) | `permissions.ts:21-25` |
| Aplicación | Páginas `requirePage`; APIs `denied()` 401/403 | `argos:src/auth/gate.ts:7-12`; `session.ts:110-117` |

### OLYMPUS (F1, referencia)
Usuarios, roles, `role_permission`, `user_permission_override`, `external_identity`, `user_session` (HMAC), `audit_event` encadenado; catálogo de permisos de ATLAS y ARGOS sembrado (no aplicado) — `oly:db/migrations/001_foundation.sql`, `002_registry_seed.sql:20-95`.

## Pendiente de verificar
- Si `argos:db/migrations/016_attendance.sql` ya está aplicada en `irl_tracking` (no se consultó la BD de ARGOS: fuera del permiso de SELECT).
- Conteo real de moldes sin cavidades en `planner_mold` (dato de memoria `cavities-per-die`, no verificado).
- Pestañas por rol de ATLAS (`atlas:src/ui/app-header.tsx`): tomadas de BA§7, no releídas línea por línea.
- Comportamiento de `/admin/cargas/[code]` para ADMIN_READONLY (oculta formularios vía `ReadOnlyProvider`, BA§7): no releído.
- Qué roles de BD usará producción (`trazabilidad_app` no existe en el servidor local, BD-ATLAS `pg_roles`).
- Decisiones de negocio abiertas que bloquean F3–F5: BR-48 (mecánica SYSTEM/REVIEW), PCASTRTG, reconciliación de metas (A05/G15) y de turnos (A10/G16), modelo único de ubicaciones (A15/G05).
- Los cambios sin commit de ATLAS (OLY-010/011/013) y de ARGOS (asistencia, piezas, process-names) aún no están aprobados por el usuario: si se revierten, cambian A01, A17, G13, G14 y las reglas de "Crear carga".
