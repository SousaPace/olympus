# Propiedad de datos del ecosistema (ATLAS · ARGOS · OLYMPUS · fuentes externas)

> Fecha: 2026-12-10 · Auditoría solo lectura. Prefijos de cita como en `MIGRATION_INVENTORY.md`
> (`atlas:` worktree ATLAS, `argos:` = `works/irl-tracking`, `oly:` = `works/olympus`, `BA§`/`BG§` briefings, `BD-ATLAS` = SELECT de solo lectura a `trazabilidad_real` el 2026-12-10).
>
> **Marcas:** ✅ **Hecho verificado** (código o BD citados) · 📝 **Propuesta** (no existe hoy; requiere aprobación).
> Clasificación OLYMPUS propuesta: **MASTER** (OLYMPUS será dueño y publica) · **OPERATIONAL** (lo sigue escribiendo la app de operación; OLYMPUS gobierna permisos/monitorea) · **EXTERNAL** (sistema externo; nadie del ecosistema lo modifica, solo se lee).

## Resumen

| Entidad | Fuente oficial hoy ✅ | Dueño hoy ✅ | Propuesta OLYMPUS 📝 |
|---|---|---|---|
| Usuarios / identidades | `trazabilidad_real.app_user` | ATLAS | MASTER (F2) |
| Roles | enum `Role` + código ATLAS | ATLAS (código) | MASTER (F2) |
| Permisos | código ATLAS y código ARGOS | cada app | MASTER catálogo/asignación; aplicación sigue en cada app |
| Productos (PN) | `product` (import único de xlsx) | ATLAS | MASTER (F3) con origen ERP |
| Precios | `product_price` (vacía) | ATLAS | MASTER (F3) |
| Procesos | `process` | ATLAS | MASTER (F3) |
| Rutas | `product_route_*` (+ parche ARGOS `erp-routings.json`) | ATLAS | MASTER (F3) |
| Shop orders | ATLAS `shop_order` (manual) y ARGOS `planner_order` (ERP) | ambos, sin enlace | EXTERNAL (ERP) + espejo |
| Máquinas DCM | código ARGOS | ARGOS | MASTER (F5) |
| Moldes / cavidades | ARGOS `planner_mold` (Excel+Symphony+manual) | ARGOS | MASTER (F5) |
| Turnos | 3 definiciones (ATLAS BD/código, Symphony, planeador) | ATLAS / Symphony / ARGOS | MASTER (F4) con "uso" |
| Metas | ATLAS `production_target` (vacía) y ARGOS `machine_day_standard` | ATLAS / ARGOS | MASTER (F4) por tipo |
| Motivos | `reason` (vacía) | ATLAS | MASTER (F3) |
| Ubicaciones de inventario | ATLAS `inventory_location` (vacía); racks ARGOS desde layout | ATLAS / ARGOS | MASTER (F6) tipado |
| Cargas / eventos | `load`, `load_event`, … | ATLAS | OPERATIONAL |
| Cajas almacén FG | ARGOS `warehouse_box` | ARGOS | OPERATIONAL |
| Plano de planta | archivo `argos:data/plant-layout.json` | ARGOS | MASTER (F5) |
| Datos Symphony | Symphony (10.101.108.71:8080) | externo | EXTERNAL |
| Historia Symphony | ARGOS `irl_tracking` (colector) | ARGOS | OPERATIONAL (derivado) |
| Archivos ERP | exportes manuales .xlsx/.csv | externo (ERP) | EXTERNAL + bitácora |
| Excel fuentes | `bd_inicial_trazabilidad.xlsx`, `Db personal.xlsm`, Tress .XLS | usuario/planta | EXTERNAL + bitácora |
| Datos de Eficiencia | app Eficiencia (10.80.60.16:3001, SQLite) | Eficiencia | EXTERNAL |
| Asistencia | Tress (reporte XLS importado a ARGOS) | Tress / ARGOS (copia) | EXTERNAL |
| Configuración de impresión | `system_config.printing` | ATLAS | MASTER (F7) |
| Config. de integraciones | `.env` de cada app | cada app | MASTER (F7) |

## Matriz detallada

Columnas: **Fuente oficial · Dueño hoy · Autorizado a modificar · Consumidores · Sincronización hoy · Identificador estable · Ante discrepancia · Si la fuente no está · Propuesta OLYMPUS**.

### Usuarios / identidades
| Campo | Valor |
|---|---|
| Fuente oficial ✅ | `trazabilidad_real.app_user` (`atlas:prisma/schema.prisma:204-217`). BD-ATLAS: 3 usuarios, 2 activos |
| Dueño hoy ✅ | ATLAS |
| Autorizado a modificar ✅ | ATLAS `config.manage` (ADMIN, SUPERADMIN) en `/admin/configuracion?tab=usuarios`; CLI `user:create`. ARGOS **nunca** escribe (`argos:src/auth/password.ts:13`) |
| Consumidores ✅ | ATLAS; ARGOS (login y rol por request, `argos:src/auth/session.ts:48-91`); OLYMPUS tiene usuarios **propios** (`oly:db/migrations/001_foundation.sql:72`) y tabla `external_identity` (`:126-134`) sin enlaces automáticos |
| Sincronización hoy ✅ | ARGOS lee en vivo por SQL (sin copia). OLYMPUS ↔ ATLAS: ninguna |
| Identificador estable ✅ | `app_user.id` (uuid); `username` único `^[a-z0-9._-]{3,40}$` (`atlas:src/application/configuration/users.ts:35-39`). ARGOS guarda `user_id` + `username` en `argos_session` |
| Ante discrepancia | ✅ ARGOS siempre toma lo de ATLAS (relee cada request). 📝 OLYMPUS: enlace manual en `external_identity`, nunca fusión automática |
| Si la fuente no está ✅ | ATLAS sin BD: nadie entra. ARGOS: no valida login ni sesión → solo modo consulta |
| Propuesta 📝 | **MASTER** en OLYMPUS (F2). Provisionar ATLAS por API; ARGOS autentica contra OLYMPUS. Compatibilidad del hash scrypt hasta que ARGOS deje de leer `app_user` |

### Roles
| Campo | Valor |
|---|---|
| Fuente oficial ✅ | enum PG `Role` + `atlas:src/domain/states.ts:5-21` |
| Autorizado a modificar ✅ | Solo con migración de ATLAS (PLANNER 2026-11-30, SUPERADMIN 2026-12-01, `atlas:prisma/migrations/2026113…`, `2026120…`) |
| Consumidores ✅ | ATLAS, ARGOS (`argos:src/auth/permissions.ts:40-50`), OLYMPUS seed (`oly:db/migrations/002_registry_seed.sql:94+`) |
| Sincronización ✅ | Manual (código duplicado en ARGOS) |
| Identificador ✅ | Nombre del rol (texto) |
| Ante discrepancia ✅ | Rol desconocido en ARGOS → sin permisos (`can()` devuelve false) |
| Si no está | n/a (código) |
| Propuesta 📝 | MASTER (F2): roles por aplicación en OLYMPUS; ATLAS/ARGOS mapean a su enum mientras exista |

### Permisos
| Campo | Valor |
|---|---|
| Fuente oficial ✅ | `atlas:src/domain/permissions.ts:14-49`; `argos:src/auth/permissions.ts:7-25` |
| Autorizado a modificar ✅ | Deploy de código |
| Consumidores ✅ | Cada app; OLYMPUS solo cataloga (`002_registry_seed.sql:51-90`) |
| Sincronización ✅ | Ninguna (catálogo copiado en el seed) |
| Identificador ✅ | Llave de acción (`config.manage`, `planner.edit`, …) |
| Ante discrepancia 📝 | Prueba automática OLYMPUS vs código de cada app; si difiere, gana el código de la app hasta F2 |
| Propuesta 📝 | MASTER catálogo + asignación; **aplicación** sigue en cada app |

### Productos (part numbers)
| Campo | Valor |
|---|---|
| Fuente oficial ✅ | ATLAS `product`; cargado una vez desde `atlas:data/source/bd_inicial_trazabilidad.xlsx` (BD-ATLAS: 416 PN). Origen de negocio: ERP (sin conexión, BA§9) |
| Autorizado a modificar ✅ | ATLAS `config.manage`; CLI `catalog:import` (solo rellena nulos) |
| Consumidores ✅ | ATLAS; ARGOS (`product` id/part_number/description/active); OLYMPUS lectura (`oly:src/application/products.ts`) |
| Sincronización ✅ | ARGOS y OLYMPUS leen en vivo por SQL read-only (rol dueño) |
| Identificador ✅ | `product.part_number` (único); `id` uuid. ERP/ARGOS usan el PN como texto |
| Ante discrepancia ✅ | 3 PN difieren entre hojas del xlsx y 4 vs ERP "Routing Detail" (BA§8.2): **sin resolver, no tocar** |
| Si la fuente no está ✅ | ARGOS: no resuelve producto/ruta (BG§4D); OLYMPUS: catálogo no disponible (pool `null`/timeout 4 s, `oly:src/infrastructure/atlas-db.ts:14-26`) |
| Propuesta 📝 | MASTER en OLYMPUS (F3) con origen ERP; ATLAS mantiene copia para su integridad referencial |

### Precios
| Campo | Valor |
|---|---|
| Fuente oficial ✅ | ATLAS `product_price` (BD-ATLAS: **0 filas**) |
| Autorizado ✅ | ATLAS `config.manage` |
| Consumidores ✅ | ATLAS (valuación, embarques), OLYMPUS (vigente) |
| Sincronización ✅ | Lectura en vivo |
| Identificador ✅ | (`product_id`, `effective_from`, `status`) |
| Ante discrepancia ✅ | Sin precio → NULL, nunca $0 (BR-47) |
| Si no está | ✅ Valores "incompletos" |
| Propuesta 📝 | MASTER (F3); fuente real de precio (ERP/finanzas) NO VERIFICADO |

### Procesos
| Campo | Valor |
|---|---|
| Fuente oficial ✅ | ATLAS `process` (141). Catálogo ERP `mt1350_operations.csv` no importado |
| Autorizado ✅ | ATLAS `config.manage`; ARGOS añade nombres en código (`argos:src/atlas/process-names.ts`, sin commit) |
| Consumidores ✅ | ATLAS, ARGOS (`code`, `name`, `department`) |
| Identificador ✅ | `process.code` (p. ej. `42SH000`, `42H0643`) |
| Ante discrepancia ✅ | ARGOS: "el catálogo gana en cuanto tiene nombre" (`process-names.ts:1-4`) |
| Propuesta 📝 | MASTER (F3); absorber nombres de planta como datos |

### Rutas
| Campo | Valor |
|---|---|
| Fuente oficial ✅ | ATLAS `product_route_version`/`product_route_step` (2312 pasos, **todos REVIEW_REQUIRED**); ARGOS `data/erp-routings.json` para 28 PN con rutas múltiples |
| Autorizado ✅ | ATLAS editor (`config.manage`); ARGOS CLI `routings:import` (solo su JSON) |
| Consumidores ✅ | ATLAS (congela en carga), ARGOS (panel de ruta, validación WIP) |
| Sincronización ✅ | ARGOS lee ATLAS en vivo + archivo propio |
| Identificador ✅ | (`product_id`, `version`); paso = `sequence`; dato ERP `routing_seq` (repetible); ERP `Rtgcode` **no existe en ATLAS** |
| Ante discrepancia ✅ | ARGOS muestra rutas ERP separadas; ATLAS las conserva mezcladas (BA§12.1) |
| Propuesta 📝 | MASTER (F3) con `Rtgcode`; tras decisión PCASTRTG |

### Shop orders
| Campo | Valor |
|---|---|
| Fuente oficial | ✅ ATLAS: captura manual (`source='MANUAL'`, `atlas:src/application/create-load.ts:62-72`; BD-ATLAS: 2). ✅ ARGOS: `planner_order.shop_order` desde ERP "Schedule By Date By Operation" (`argos:db/migrations/010_planner_shop_order.sql`) |
| Autorizado ✅ | ATLAS CC al crear carga; ARGOS `planner.edit` (import/órdenes) |
| Consumidores ✅ | Cada app la suya |
| Sincronización ✅ | **Ninguna entre apps** |
| Identificador ✅ | Número de SO (texto) |
| Ante discrepancia ✅ | ATLAS: SO con otro PN → evento `SHOP_ORDER_PN_DIFFERS`. Entre apps: no se detecta |
| Propuesta 📝 | EXTERNAL (ERP); OLYMPUS guarda bitácora de archivos ERP y expone catálogo de SO a ATLAS (`ExternalShopOrderSource`, `atlas:src/application/ports.ts:13-22`) |

### Máquinas / DCM
| Campo | Valor |
|---|---|
| Fuente oficial ✅ | Código ARGOS `argos:src/plant-map/machine-names.ts` (36 en mapa) + DCM 47 (`argos:src/planner/machines.ts`). No hay tabla en ninguna BD |
| Autorizado ✅ | Deploy de ARGOS |
| Consumidores ✅ | Mapa, planeador, colector, producción |
| Identificador ✅ | Symphony `ser` (p. ej. `DB4004` = DCM 39); nombre `DCM nn`; ERP `42H{ton}{nn}` (`argos:src/planner/erp-schedule.ts:77-79`); slot `Mnn` del mapa |
| Ante discrepancia ✅ | DCM 32/33/36 `ser:null` (sin Symphony); "DCM 51" duplicado en Symphony → se usa `DCM51` |
| Si no está | ✅ Symphony caído → máquinas sin estado |
| Propuesta 📝 | MASTER (F5): tabla con los cuatro identificadores |

### Moldes / cavidades
| Campo | Valor |
|---|---|
| Fuente oficial ✅ | ARGOS `planner_mold` (`source` excel/symphony/manual), `planner_machine_rate`; Excel "Db personal.xlsm" Sheet1 (`argos:scripts/planner-import.mts:15-22`); Symphony `downtime.aspx` (`argos:src/planner/symphony.ts:31-52`) |
| Autorizado ✅ | `planner.edit` (manual); CLI y sync no sobrescriben `manual` |
| Consumidores ✅ | Planeador, piezas (`argos:src/symphony/pieces-server.ts`, sin commit) |
| Identificador ✅ | `die_id` |
| Ante discrepancia ✅ | Manual > medida por máquina > default (BG§8); ERP rate vs Symphony pendiente |
| Si no está | ✅ Piezas = DATA GAP (`pieces-server.ts:13-15`) |
| Propuesta 📝 | MASTER (F5) con fuente por campo |

### Turnos
| Campo | Valor |
|---|---|
| Fuente oficial ✅ | (1) ATLAS `shift_schedule_version` (BD-ATLAS: 0 → default `atlas:src/domain/shifts.ts:20-31`, 07:30/15:30/23:30). (2) Symphony 23/7/15 copiado en `argos:src/symphony/shifts.ts:11-15`. (3) Planeador 06:30/14:30/22:30 en `argos:src/planner/calendar.ts:3-6` |
| Autorizado ✅ | (1) ATLAS `config.manage`; (2) Symphony (externo) + deploy ARGOS; (3) deploy ARGOS |
| Consumidores ✅ | (1) sesiones/metas ATLAS; (2) producción/meta ARGOS; (3) planeador |
| Ante discrepancia ✅ | No se reconcilian (BA§9 lo reconoce) |
| Propuesta 📝 | MASTER (F4): calendarios con propósito explícito; no unificar valores sin regla |

### Metas
| Campo | Valor |
|---|---|
| Fuente oficial ✅ | ATLAS `production_target` (0 filas); ARGOS `machine_day_standard` (calculada por colector) |
| Autorizado ✅ | ATLAS `config.manage`; ARGOS: colector (no editable) |
| Identificador ✅ | ATLAS (periodo, PN?, turno?, proceso?, `effective_from`); ARGOS (`production_day`, `ser`) |
| Ante discrepancia | ✅ Son conceptos distintos (piezas por PN vs disparos por máquina); sin regla de cruce |
| Propuesta 📝 | MASTER (F4) con tipo de meta; la de disparos queda como derivada |

### Motivos
| Fuente ✅ `reason` (0 filas; texto libre por BR-42) · Dueño ✅ ATLAS · Modificar ✅ `config.manage` · Consumidores ✅ ATLAS · Identificador ✅ (`category`, `code`) · Propuesta 📝 MASTER (F3) |
|---|

### Ubicaciones de inventario
| Campo | Valor |
|---|---|
| Fuente oficial ✅ | ATLAS `inventory_location` (0 filas; solo inventario físico, DG-03); ARGOS racks/áreas derivados del plano (`argos:src/warehouse/racks.ts`, `racksFromLayout`) |
| Autorizado ✅ | ATLAS ADMIN/SUPERADMIN (`assertCampaignAdmin`); ARGOS `layout.edit` (vía plano) |
| Identificador ✅ | ATLAS `code`; ARGOS rack letra + lado + posición 1–30 |
| Ante discrepancia ✅ | Sin cruce |
| Propuesta 📝 | MASTER (F6) catálogo tipado; requiere regla del usuario |

### Cargas / eventos (trazabilidad)
| Campo | Valor |
|---|---|
| Fuente oficial ✅ | ATLAS `load`, `load_route_step`, `load_event`, `seal`, `hold`, … (BD-ATLAS: 3 cargas) |
| Autorizado ✅ | Solo casos de uso ATLAS (matriz de permisos + triggers append-only) |
| Consumidores ✅ | ATLAS; ARGOS lee `load`, `load_route_step`, `hold`, `quantity_discrepancy` (`argos:src/atlas/plant-query.ts:24-40`) |
| Identificador ✅ | `load.code` (`^(RETURN-)?LOAD-[0-9]{6,}(-R[0-9]+)*$`), `revision` → `-mN` |
| Ante discrepancia ✅ | ARGOS espeja reglas de estado a mano (`argos:src/atlas/status.ts`, MIRROR) |
| Si no está ✅ | ARGOS sin posiciones WIP |
| Propuesta 📝 | OPERATIONAL (ATLAS); OLYMPUS solo ingesta de auditoría |

### Cajas del almacén FG/WIP
| Fuente ✅ ARGOS `warehouse_box` · Modificar ✅ `warehouse.edit` · Consumidores ✅ mapa, export · Identificador ✅ id serial + (rack, lado, posición) · Ante discrepancia ✅ "la captura es la verdad"; no se cruza con `inventory_state=WAREHOUSE` de ATLAS · Propuesta 📝 OPERATIONAL (ARGOS) |
|---|

### Plano de planta
| Campo | Valor |
|---|---|
| Fuente oficial ✅ | Archivo `argos:data/plant-layout.json` (cambios sin commit) + `data/layout-history/` (gitignored) |
| Autorizado ✅ | `layout.edit` vía `POST /api/layout` |
| Consumidores ✅ | Mapa, almacén (racks), overlay Eficiencia |
| Sincronización ✅ | Lectura de archivo por request (`argos:src/plant-map/official-layout.ts:9-20`) |
| Identificador ✅ | `savedAt`; piezas por id/label |
| Si no está ✅ | Mapa usa render anterior; almacén sin racks válidos |
| Propuesta 📝 | MASTER (F5) versionado con autor |

### Datos Symphony
| Fuente ✅ Symphony `http://10.101.108.71:8080/` · Dueño ✅ externo · Modificar ✅ nadie del ecosistema (solo lectura, `argos:src/history/export-xlsx.ts:1082`) · Consumidores ✅ ARGOS (vivo + colector) · Identificador ✅ `ser` · Si no está ✅ `fetch` devuelve null → sin estado; colector registra en `collector_status` · Propuesta 📝 EXTERNAL |
|---|

### Historia Symphony (derivada)
| Fuente ✅ ARGOS `irl_tracking` (`machine_hour`, `machine_day`, `plant_day`, `machine_state`, `report_shift`, `report_day`, `collector_status`, `machine_day_standard`) · Escribe ✅ colector y scripts · Identificador ✅ (`ser`, `hour_start`/`day`) · Ante discrepancia ✅ hora faltante = desconocida, nunca 0; `audit:metrics` ±0.1 % (BG§8) · Propuesta 📝 OPERATIONAL (ARGOS); OLYMPUS monitorea salud |
|---|

### Archivos ERP
| Campo | Valor |
|---|---|
| Fuente ✅ | Exportes manuales: "Schedule By Date By Operation", PERP1001 (`argos:src/app/api/planner/import/route.ts`), "Routing Detail.XLSX" (`argos:scripts/routings-import.mts`); `mt1350_operations.csv` y Tag Files **no importados** (BA§9) |
| Modificar ✅ | Nadie (solo lectura de archivos) |
| Sincronización ✅ | Subida manual on-demand; `planner_import` guarda nombres y `imported_by` (texto) |
| Identificador ✅ | SO, PN, operación `42…`, die |
| Propuesta 📝 | EXTERNAL; OLYMPUS bitácora (hash, fecha, quién) y, si IT lo permite, conexión directa |

### Excel fuentes (no ERP)
| Archivo | Uso ✅ | Propuesta 📝 |
|---|---|---|
| `atlas:data/source/bd_inicial_trazabilidad.xlsx` | Catálogo inicial ATLAS (A12) | EXTERNAL, congelado con sha256 |
| `Downloads/Db personal.xlsm` Sheet1 | Cavidades/tiros por molde (G08) | EXTERNAL → migrar a MASTER moldes |
| Tress "Asistencia Diaria" .XLS | Asistencia (G14, sin commit) | EXTERNAL |
| Plantilla KPI Executive Dashboard | Fuera de ATLAS/ARGOS (proyecto VARIOS) | NO VERIFICADO en este alcance |

### Datos de Eficiencia
| Campo | Valor |
|---|---|
| Fuente oficial ✅ | App Eficiencia (`works/eficiencia-sqlite`; rutas `src/app/api/turno-actual/route.ts`, `src/app/exportar/route.ts`, puerto 3001) en `http://10.80.60.16:3001` (`argos:.env`) |
| Modificar ✅ | Solo Eficiencia; ARGOS nunca lee su BD (`argos:src/eficiencia/client.ts:9-12`) |
| Consumidores ✅ | ARGOS `/acabado`, overlay del mapa, `/api/eficiencia` |
| Identificador ✅ | Mesa (label del plano), turno, fecha; contrato `version: 1` (`argos:src/eficiencia/shift.ts:52`) |
| Ante discrepancia ✅ | ARGOS muestra lo que llega; versión ≠ 1 → "sin datos" |
| Si no está ✅ | `errors[]` por parte; sin URL → todo null |
| Propuesta 📝 | EXTERNAL; registrar contrato y URL en OLYMPUS |

### Asistencia (Tress)
| Fuente ✅ Tress (reporte XLS; API/SQL pendiente de IT, BG§4E) · Copia ✅ ARGOS `attendance_*` (migración 016 sin commit) · Modificar ✅ CLI `attendance:import` · Identificador ✅ `emp_no` (Tress) — **sin enlace** con `app_user` · Propuesta 📝 EXTERNAL; vínculo empleado↔usuario solo si el usuario lo decide |
|---|

### Configuración de impresión e integraciones
| Entidad | Hoy ✅ | Propuesta 📝 |
|---|---|---|
| Impresora Zebra | `system_config.printing` (llave ausente en BD-ATLAS → BROWSER) | MASTER F7 |
| URLs/BD de integraciones | `.env` de ARGOS/ATLAS/OLYMPUS (con rol dueño `trazabilidad` para leer ATLAS) | MASTER F7, secretos fuera de la BD de config |
| Registro de apps | OLYMPUS `application` (`oly:db/migrations/002_registry_seed.sql:5-17`) | ya MASTER (F1) |

## Pendiente de verificar
- Fuente de negocio de precios (ERP/finanzas) y si deben venir de un archivo.
- Esquema y reglas internas de Eficiencia (solo se verificó existencia de rutas; fuera del alcance de auditoría).
- Contenido real de `irl_tracking` (no se consultó: solo se permitió SELECT a ATLAS): filas de `planner_mold`, `warehouse_box`, si existe `attendance_*`.
- Si existe un rol de solo lectura en el servidor de producción (en el Postgres local no existen `irl_reader` ni `trazabilidad_app`).
- Identificador de empleado común entre Tress, ATLAS y OLYMPUS: no existe hoy; requiere decisión.
- Reglas de reconciliación turnos/metas/ubicaciones/SO entre apps: BUSINESS RULE REQUIRED.
