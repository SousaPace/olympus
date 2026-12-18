# Registro de decisiones (ADR)

Estados posibles: **Aprobada** (por el dueño), **Tomada** (decisión técnica reversible tomada por OLYMPUS dentro de su autonomía), **Propuesta** y **Sustituida**.

## ADR-001 · OLYMPUS es una app nueva y separada, en el mismo stack · Tomada (2026-12-10)
Usa Next 16, React 19, TypeScript y Postgres local, como ATLAS y ARGOS, en un repositorio propio (`works/olympus`) y una base de datos propia (`olympus`). Es un monolito modular, sin microservicios.
**Por qué:** es el stack que IT ya opera y facilita reutilizar el kit visual y el formato de contraseñas.
**Impacto:** OLYMPUS es un servicio más que hay que desplegar (DEPLOYMENT.md).

## ADR-002 · SQL explícito con `pg` en lugar de Prisma · Tomada
**Por qué:** las garantías centrales viven en la BD (auditoría encadenada y append-only con triggers, anti-DELETE, rol de ejecución sin DDL) y en SQL fino (advisory locks, `FOR UPDATE`, `row_version`). Con migraciones SQL versionadas por checksum, eso queda visible y revisable.
**Costo:** escribir los tipos de las consultas a mano.

## ADR-003 · Auditoría append-only encadenada por hash, en la misma transacción · Tomada
Un cambio administrativo sin su evento no puede confirmarse. La cadena se verifica desde la UI (`audit_verify_chain`).
**Límite:** el dueño de la BD (`olympus_owner`) puede desactivar los triggers. Protege contra la app y contra errores, no contra un administrador de BD malicioso. La retención de registros requiere decisión del dueño.

## ADR-004 · Los permisos de ATLAS y ARGOS se declaran, pero no se aplican todavía · Tomada
Existen en el catálogo con `enforced = false` y la UI lo dice en cada lugar. No se presenta como integración algo que no lo es.

## ADR-005 · Zona horaria de planta America/Mexico_City · Tomada
Es el mismo valor que usan ATLAS (`src/domain/shifts.ts`) y ARGOS (`src/history/db.ts`). La BD guarda en UTC. Las fechas se muestran y filtran en la hora de planta.

## ADR-006 · Política de sesión: 10 h máximo, 60 min de inactividad · Propuesta (pendiente del dueño)
Es razonable para una herramienta administrativa de escritorio. Si el dueño confirma otros valores, solo cambian las constantes de `src/infrastructure/sessions.ts`.

## ADR-007 · Ningún rol de referencia se crea automáticamente · Tomada
Solo existe SUPERADMIN. El documento maestro lista roles de referencia (Gerente, Supervisor, etc.), pero no define qué otorga cada uno. Crearlos con permisos supuestos sería inventar reglas de negocio.

## ADR-008 · El catálogo de números de parte se lee de ATLAS en solo lectura (fase 1) · Tomada
ATLAS sigue siendo la fuente oficial. OLYMPUS no escribe en la BD de ATLAS. La edición llega en F3, a través de servicios de dominio de ATLAS.

## ADR-009 · Ubicación y puerto: `works/olympus` en el 3002 · Tomada
El 3000 es de ARGOS y el 3001 de ATLAS. No se abrió ningún puerto ni reenviador en Windows.

## Decisiones pendientes del dueño

| ID | Decisión | Por qué importa |
|---|---|---|
| P-01 | Cuenta del primer Superadministrador (usuario y nombre) | Sin ella nadie puede entrar a OLYMPUS en el entorno de desarrollo |
| P-02 | Política de sesión (ADR-006) y si se exigirá MFA a administradores | Seguridad |
| P-03 | Qué operaciones de ATLAS y ARGOS siguen si OLYMPUS cae, y por cuánto tiempo | Diseño de F2 (API_CONTRACTS §3) |
| P-04 | Qué otorga cada rol de referencia (Gerente, Supervisor, Cycle Counter…) | Crear roles sin inventar reglas |
| P-05 | Fuente oficial de turnos: hay 3 definiciones (ATLAS 07:30/15:30/23:30, Symphony 23/7/15, planeador ARGOS 06:30/14:30/22:30) | F4 Turnos (DATA_OWNERSHIP) |
| P-06 | ~~Logotipo oficial~~ Recibido 2026-12-10 | — |
| P-07 | Commit inicial del repositorio `works/olympus` y dónde se respalda | Nada tiene commit todavía |
