# Integraciones existentes (verificadas en código)

> Fecha: 2026-12-10 · Auditoría solo lectura. Prefijos: `atlas:` worktree ATLAS, `argos:` = `works/irl-tracking`, `oly:` = `works/olympus`; `BA§`/`BG§` briefings.
> **Hosts y puertos** se listan como **configuración actual** (de `.env`/código). Todos deben pasar a ser **configuración administrada por OLYMPUS** (Tecnología → Integraciones, F7). Ningún secreto se reproduce aquí.

## Resumen

| # | Integración | Tipo | Origen → Destino | Dirección | Frecuencia | App |
|---|---|---|---|---|---|---|
| I1 | Symphony — estado en vivo | HTTP POST JSON a servicio ASP.NET `.asmx` (ScriptService; no sobre XML SOAP) | Symphony → ARGOS | Lectura | Por render del mapa (refresco 15 s) | ARGOS |
| I2 | Symphony — causas de scrap por disparo | HTTP POST JSON `.asmx` | Symphony → ARGOS | Lectura | Por render, caché 60 s por máquina | ARGOS |
| I3 | Symphony — Stoppage Report | Scraping HTML WebForms (postbacks) `.aspx` | Symphony → ARGOS BD | Lectura | Colector cada 60 min; `backfill` manual | ARGOS |
| I4 | Symphony — Std Rate y cavidades del molde montado | Scraping HTML `.aspx` | Symphony → ARGOS BD | Lectura | Colector cada 60 min; `POST /api/planner/sync`; `planner:import` | ARGOS |
| I5 | Symphony — historial por disparo | HTTP POST JSON `.asmx` | Symphony → ARGOS BD | Lectura | Manual `recover:hours` | ARGOS |
| I6 | Colector de historia Symphony | Proceso Node (estados, buckets) usando I1/I3/I4 | Symphony → ARGOS BD `irl_tracking` | Lectura externa / escritura propia | 60 s / 5 min / 60 min | ARGOS |
| I7 | Eficiencia — turno actual | HTTP GET JSON (contrato v1) | Eficiencia → ARGOS | Lectura | `/acabado` cada 30 s; mapa cada 15 s | ARGOS |
| I8 | Eficiencia — reporte del día | HTTP GET `.xlsx` (ExcelJS) | Eficiencia → ARGOS | Lectura | `/acabado` cada 30 s | ARGOS |
| I9 | ATLAS BD (`trazabilidad_real`) | PostgreSQL SQL directo, sesión read-only | ATLAS → ARGOS | Lectura | Por request | ARGOS |
| I10 | ATLAS BD (`trazabilidad_real`) | PostgreSQL SQL directo, sesión read-only | ATLAS → OLYMPUS | Lectura | Por request | OLYMPUS |
| I11 | ERP — Schedule + PERP1001 | Archivos `.xlsx` subidos (multipart) | ERP (manual) → ARGOS BD | Lectura de archivo | On-demand | ARGOS |
| I12 | ERP — Routing Detail | Archivo `.XLSX` por CLI (JSZip) | ERP (manual) → `argos:data/erp-routings.json` | Lectura de archivo | On-demand | ARGOS |
| I13 | Excel "Db personal.xlsm" | Archivo por CLI (ExcelJS) | Usuario → ARGOS BD | Lectura de archivo | On-demand | ARGOS |
| I14 | Tress "Asistencia Diaria" | Archivo `.XLS` BIFF por CLI (sin commit) | Tress (manual) → ARGOS BD | Lectura de archivo | On-demand | ARGOS |
| I15 | Catálogo inicial | Archivo `.xlsx` por CLI (ExcelJS) | Usuario → ATLAS BD | Lectura de archivo | Una vez (aplicado 1 vez) | ATLAS |
| I16 | Impresora Zebra | TCP crudo puerto 9100 (ZPL) | ATLAS → impresora | Escritura (salida) | Por impresión | ATLAS |
| I17 | Sampras MES | — | — | — | — | **No integrado** |
| I18 | Tress SistemaTressAPI / SQL Server | — | — | — | — | **No integrado** (pendiente IT) |

## Detalle

### I1 · Symphony — estado en vivo
| Campo | Valor |
|---|---|
| Endpoint | `POST {SYMPHONY_URL}OverviewMethods.asmx/GetSummaryUpdate`, body `{pLastDataRevLevel:1}`, `no-store`, timeout 5 s (`argos:src/symphony/fetch.ts:12,78-90`) |
| Config actual | `SYMPHONY_URL=http://10.101.108.71:8080/` (`argos:.env`, `.env.example`); zona `PLANT_TIME_ZONE` (default America/Mexico_City, `fetch.ts:71`) |
| Consumidor | Mapa `/` (refresco `REFRESH_MS = 15_000`, `argos:src/app/plant-map.tsx:103,176`), `/produccion` |
| Falla hoy | `null` si sin URL, HTTP ≠ 2xx o excepción (`fetch.ts:79-90`) → máquinas **sin estado** (no inventa) |
| Mapeo de IDs | `ser` Symphony → slot/nombre (`argos:src/plant-map/machine-names.ts`), → planeador (`SER_TO_MACHINE`, `argos:src/planner/machines.ts`) |
| Escritura | Ninguna |

### I2 · Symphony — causas de scrap
| Campo | Valor |
|---|---|
| Endpoint | `POST DetailMethods.asmx/GetSpcProductionDataByCount` y `GetSpcByShots` (`argos:src/symphony/scrap-cause-fetch.ts:3-4,25-30,53,73-80`), timeout 5 s, caché 60 s (`:19-21`) |
| Falla hoy | Causa `null` por máquina; sigue el mapa |
| IDs | `ser` |

### I3 · Symphony — Stoppage Report
| Campo | Valor |
|---|---|
| Endpoint | `reports/overview/stoppageReport.aspx` (WebForms postbacks, timeout 60 s; `argos:src/symphony/stoppage-report.ts:2,181,193`) |
| Destino | `report_shift`, `report_day` (`argos:db/migrations/001_history.sql:58-80`) |
| Frecuencia | Colector cada 60 min, últimos 31 días faltantes (`argos:scripts/collector.mts:32,36,81-90`); `pnpm backfill` (`argos:scripts/backfill-reports.mts`) |
| Falla hoy | `collector_status`; día faltante se reintenta en la siguiente hora |
| IDs | Día de producción 6:00→6:00 × turno 1–3; `ser` desde `downtime.aspx?serial=` (`stoppage-report.ts:83`) |

### I4 · Symphony — Std Rate y cavidades
| Campo | Valor |
|---|---|
| Endpoint | `reports/detail/downtime.aspx?serial=&date=` (`argos:src/planner/symphony.ts:4,31-55`, timeout 60 s) |
| Destino | `planner_mold` / `planner_machine_rate` (no sobrescribe `manual`); `machine_day_standard` |
| Disparadores | Colector `RATES_EVERY_MS` 60 min (`collector.mts:33`); `POST /api/planner/sync` (`planner.edit`, 502 si falla, `argos:src/app/api/planner/sync/route.ts`); `planner:import` |
| IDs | `ser` → máquina; molde = `die_id` |

### I5 · Symphony — historial por disparo
| Campo | Valor |
|---|---|
| Endpoint | `POST DetailMethods.asmx/GetSpcForTimeline` (`argos:scripts/recover-hours.mts:3,78`) |
| Destino | `machine_hour` con `source='disparos'` (`argos:db/migrations/003_recovered_hours.sql`) |
| Frecuencia | Manual (`pnpm recover:hours`) |
| Falla hoy | Log `logs/recover-hours*.log` (BG§9) |

### I6 · Colector
| Campo | Valor |
|---|---|
| Proceso | `pnpm collector` (`argos:scripts/collector.mts:1-106`): estados 60 s, buckets 5 min, reportes 60 min, rates 60 min |
| Destino | `irl_tracking` (`IRL_DATABASE_URL`; se niega si es igual a `ATLAS_DATABASE_URL`, `argos:src/history/db.ts:14-17`) |
| Falla hoy | Tabla `collector_status`; `/estadisticas` marca stale >3 min (BG§6); el proceso **se cae con WSL** y se relanza a mano (BG§9). Hueco <24 h se rellena; estados perdidos no |
| Config actual | `IRL_DATABASE_URL` → `localhost:5432/irl_tracking` con rol dueño `trazabilidad` (`argos:.env`) |

### I7 · Eficiencia — `/api/turno-actual`
| Campo | Valor |
|---|---|
| Endpoint | `GET {EFICIENCIA_URL}/api/turno-actual`, timeout 9 s (`argos:src/eficiencia/client.ts:16-18,42-44`); contrato `version === 1` (`argos:src/eficiencia/shift.ts:52`); proveedor `works/eficiencia-sqlite/src/app/api/turno-actual/route.ts` |
| Config actual | `EFICIENCIA_URL=http://10.80.60.16:3001`, `EFICIENCIA_PUBLIC_URL=http://10.80.60.16:3001` (`argos:.env`); `.env.example` usa `http://localhost:3001` |
| Consumidor | Overlay del mapa, `/acabado`, `GET /api/eficiencia` (público; sin URL → `{error:"sin EFICIENCIA_URL"}`, `argos:src/app/api/eficiencia/route.ts:17-19`) |
| Falla hoy | `errors[]` por parte; versión distinta → "sin datos"; sin URL → todo null (`client.ts:95-103`) |
| IDs | Mesa = label del plano (`argos:src/editor/layout.ts`); turno/fecha de Eficiencia |
| Regla | ARGOS nunca lee la BD de Eficiencia ni modifica su código; solo lo que entrega la copia de IT (BG§4B) |

### I8 · Eficiencia — `/exportar`
| Campo | Valor |
|---|---|
| Endpoint | `GET {EFICIENCIA_URL}/exportar?fecha=` (xlsx), timeout 15 s (`client.ts:18,71-73`); hojas Planeación, Detalle por hora, Resumen, Por mesa (`argos:src/eficiencia/{queue,hours,shifts-report}.ts`) |
| Frecuencia | `/acabado` `REFRESH_MS = 30_000` (`argos:src/app/acabado/finishing-view.tsx:32`) |
| Falla hoy | Igual que I7; aviso de "stale" en pantalla (`finishing-view.tsx:33,94`) |

### I9 · ARGOS lee la BD de ATLAS
| Campo | Valor |
|---|---|
| Conexión | `pg.Pool` max 3, `-c default_transaction_read_only=on -c TimeZone=UTC` (`argos:src/atlas/db.ts:11-19`) |
| Config actual | `ATLAS_DATABASE_URL` → `localhost:5432/trazabilidad_real` con **rol dueño `trazabilidad`** (`argos:.env`); `.env.example` propone `irl_reader` (no existe en el Postgres local) |
| Tablas/columnas leídas | `app_user`, `load`, `load_route_step`, `hold`, `quantity_discrepancy`, `product`, `product_route_version`, `product_route_step`, `process` (`argos:src/auth/session.ts:50,85`; `argos:src/atlas/plant-query.ts:24-40`; `part-route-query.ts`; `department-load.ts`) — coincide con BA§13 |
| Frecuencia | Por request (login, mapa, almacén, planeador) |
| Falla hoy | Pool lanza si falta la URL; pantallas no resuelven producto/ruta; login imposible (BG§4D) |
| IDs | `app_user.id` (uuid) en `argos_session.user_id`; `product.part_number`; `process.code`; `load.code` + `revision` |
| Riesgo | Cualquier cambio de columna/enum/hash en ATLAS rompe ARGOS sin aviso automático |

### I10 · OLYMPUS lee la BD de ATLAS
| Campo | Valor |
|---|---|
| Conexión | Pool max 3, read-only, `statement_timeout` 10 s, conexión 4 s (`oly:src/infrastructure/atlas-db.ts:14-26`) |
| Config actual | `ATLAS_DATABASE_URL` → `trazabilidad_real` con rol dueño `trazabilidad` (`oly:.env`) |
| Tablas | `product`, `product_price` (`oly:src/application/products.ts:47-54,116`) |
| Falla hoy | Pool `null` sin URL; error registrado en log (`products.ts`, `log`) |

### I11 · ERP — Schedule + PERP1001
| Campo | Valor |
|---|---|
| Endpoint | `POST /api/planner/import` multipart (`schedule`, `inventory`, `mode=preview|apply`), solo `.xlsx`, `denied(planner.edit)` (`argos:src/app/api/planner/import/route.ts:21-90`) |
| Parsers | `argos:src/planner/erp-schedule.ts` (op `42H{ton}{nn}` → `DCM nn`, `:77-79`), `erp-inventory.ts`, `erp-reconcile.ts` |
| Destino | `planner_order`, `planner_inventory`, `planner_import` (nombres de archivo, `imported_by` = display name, `argos:db/migrations/015_planner_auto.sql:56-64`) |
| Falla hoy | 400 con mensaje si el archivo no se lee; sin bitácora de hash |
| IDs | SO (texto), PN, operación ERP, die |

### I12 · ERP — Routing Detail
| Campo | Valor |
|---|---|
| Proceso | `pnpm routings:import [ruta]` (default `/mnt/c/Users/q6ujxs1/Downloads/Routing Detail.XLSX`), JSZip (`argos:scripts/routings-import.mts:1-30`) |
| Destino | `argos:data/erp-routings.json` (solo PN con >1 ruta); lector tolera ausencia → `{}` (`argos:src/atlas/routings-file.ts:9-17`) |
| IDs | PN + tipo de ruta (STANDARD, ALTERNATE, ALTERN, PCASTRTG) |

### I13 · Excel "Db personal.xlsm"
| Campo | Valor |
|---|---|
| Proceso | `pnpm planner:import [ruta]` (default `Downloads/Db personal.xlsm`, hoja `Sheet1`) + sync Symphony (`argos:scripts/planner-import.mts:1-30`) |
| Destino | `planner_mold` (`source='excel'`; `manual` nunca se sobrescribe) |
| IDs | `die_id` |

### I14 · Tress — reporte XLS (sin commit)
| Campo | Valor |
|---|---|
| Proceso | `pnpm attendance:import "<XLS>" [--fecha]` (`argos:scripts/attendance-import.mts`), parser BIFF `argos:src/attendance/tress-xls.ts` |
| Destino | `attendance_import`, `attendance_row`, `attendance_department` (`argos:db/migrations/016_attendance.sql`); reimportar el mismo archivo lo reemplaza (`argos:src/attendance/store.ts:11-25`) |
| Falla hoy | El script lanza error (archivo sin empleados, fecha inválida) |
| IDs | `emp_no` de Tress; departamento numérico |
| Conexión directa | **No existe.** Hallazgos de BG§4E (host 10.101.108.22, SistemaTressAPI, SQL 1433) no se usan en código |

### I15 · Catálogo inicial ATLAS
| Campo | Valor |
|---|---|
| Proceso | `DATA_MODE=REAL pnpm catalog:import <xlsx> [--apply] [--report f.json]` (`atlas:package.json:22`, `atlas:src/application/catalog-import/run.ts:42-56`) |
| Destino | `product`, `process`, `product_route_*`, `catalog_import` (BD-ATLAS: 1 corrida) |
| Falla hoy | Rechazo si env ≠ REAL, BD marcada MOCK, BD sin marca con datos o errores en el archivo |
| IDs | `part_number`, `process.code` |

### I16 · Impresora Zebra
| Campo | Valor |
|---|---|
| Canal | TCP `host:9100`, timeout 5 s (`atlas:src/infrastructure/printing/network-printer.ts:4-25`) |
| Config actual | `system_config.printing` `{mode, host, port, dpi, darkness}` (`atlas:src/infrastructure/config/system-config.ts:18-38`); BD-ATLAS: llave ausente → modo BROWSER. IP de la Zebra pendiente de IT (handoff-atlas 2026-12-10) |
| Falla hoy | Error de timeout/conexión → mensaje al operador; impresión registrada como evento `TICKET_PRINTED` |

### I17 · Sampras MES — no integrado
Única referencia en código: comentario en `argos:src/planner/erp-schedule.ts:5` (grupos de tonelaje cruzados contra Sampras). ATLAS: ninguna referencia (`grep` sobre `atlas:src`). Datos de conexión (`10.80.60.26:82`) solo en memoria `sampras-mes`: **NO VERIFICADO en código**.

### I18 · Tress API / SQL Server — no integrado
Sin driver `mssql` en `argos:package.json`; sin código de red hacia Tress. Pendiente de usuario read-only de IT (BG§4E).

## Configuración actual que debe administrar OLYMPUS (F7)

| Variable / dato | Valor actual (sin secretos) | Dónde |
|---|---|---|
| `SYMPHONY_URL` | `http://10.101.108.71:8080/` | `argos:.env` |
| `EFICIENCIA_URL`, `EFICIENCIA_PUBLIC_URL` | `http://10.80.60.16:3001` | `argos:.env` |
| `ATLAS_DATABASE_URL` (ARGOS) | `trazabilidad@localhost:5432/trazabilidad_real` | `argos:.env` |
| `IRL_DATABASE_URL` | `trazabilidad@localhost:5432/irl_tracking` | `argos:.env` |
| `ATLAS_DATABASE_URL` (OLYMPUS) | `trazabilidad@localhost:5432/trazabilidad_real` | `oly:.env` |
| `DATABASE_URL` / `MIGRATE_DATABASE_URL` (ATLAS) | apuntan a la demo `trazabilidad`; el :3001 real se arranca con variables en línea (BA§10) | `atlas:.env` (no releído) |
| `PLANT_TIME_ZONE` | default `America/Mexico_City` | `argos:src/symphony/fetch.ts:71` |
| Impresora Zebra | `system_config.printing` (ausente) | BD ATLAS |
| Puertos de apps | ARGOS 3000 (`argos:package.json`), ATLAS 3001 (arranque manual, BA§10), OLYMPUS 3002 (`oly:package.json`), Eficiencia 3001 en 10.80.60.16 | — |
| Registro de apps | `application.base_url/health_url` | `oly:db/migrations/002_registry_seed.sql:5-17` |

## Riesgos de integración
1. **Rol dueño `trazabilidad`** usado para leer ATLAS desde ARGOS y OLYMPUS; la única protección es la sesión read-only (un `SET` o `BEGIN READ WRITE` explícito la anula). `irl_reader` y `trazabilidad_app` no existen en el Postgres local.
2. Contrato ARGOS↔ATLAS por SQL sin versión: renombres en ATLAS rompen login y mapa.
3. Symphony se consume por endpoints internos de su UI (`.asmx` + scraping `.aspx`): cambios de Symphony rompen sin aviso.
4. Colector sin supervisor: huecos de `machine_state` se pierden.
5. ERP solo por archivos manuales sin hash ni bitácora de quién (salvo nombre en `planner_import`).
6. Eficiencia: contrato v1 sin monitoreo central; caída solo visible en pantalla.

## Pendiente de verificar
- `atlas:.env` (no se abrió: contiene secretos y no aporta al inventario); el `DATABASE_URL` real del :3001 está en el comando de arranque (BA§10).
- Si Eficiencia en 10.80.60.16 expone otros endpoints que ARGOS no usa (fuera de alcance).
- Credenciales y protocolo de Sampras (solo memoria).
- Frecuencia efectiva de GetSummaryUpdate: el código refresca el mapa cada 15 s (`plant-map.tsx:103`); BG§4A dice "cada 5 s" — sin otra evidencia de 5 s en código.
- Estado real de `collector_status` (BD de ARGOS no consultada).
