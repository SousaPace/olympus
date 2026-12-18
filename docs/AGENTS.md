# Tareas delegables a los agentes

La coordinación de agentes todavía ocurre **fuera de la app** (OLYMPUS, agente herdr w6, con registro en `works/dashboard/.claude/worktrees/olympus/olympus/REGISTRO.md`). El módulo de IA dentro de la app es la fase F8. Ninguna de estas tareas se ha enviado aún: requieren el visto bueno del dueño, porque tocan ATLAS o ARGOS.

| ID | Agente | Tarea | Depende de | Criterio de aceptación |
|---|---|---|---|---|
| T-ARG-1 | ARGOS | Exponer `GET /api/health` con el contrato de API_CONTRACTS §1 (estado de BD y del colector Symphony) | — | `curl :3000/api/health` devuelve 200 `{status:"ok",db:"ok"}` y 503 si la BD cae; el dashboard de OLYMPUS muestra "Operativo" |
| T-ATL-1 | ATLAS | Rol de BD `atlas_reader` (solo SELECT) para OLYMPUS y ARGOS (KI-01) | Autorización del dueño | OLYMPUS y ARGOS funcionan con el rol nuevo; cualquier intento de escritura falla |
| T-ATL-2 | ATLAS | Diseñar el lado ATLAS del contrato de autorización F2: dónde llamar a OLYMPUS en lugar de `can(role, action)`, caché y comportamiento sin conexión | P-03 | ADR conjunto; no hay cambio de código hasta aprobarlo |
| T-ARG-2 | ARGOS | Igual que T-ATL-2 para ARGOS, conservando la consulta pública sin login | P-03 | ADR conjunto |
| T-ATL-3 | ATLAS | Endpoints administrativos versionados para productos y precios (`/api/v1/admin/products`), usando los servicios de `src/application/configuration` | F3 aprobada | Mismas reglas y auditoría que la pantalla de Configuración; pruebas de integración |
| T-VAR-1 | VARIOS | Logotipo de OLYMPUS: preparar las versiones web a partir del arte oficial cuando el dueño lo entregue (sin redibujar) | P-06 | PNG transparente recortado, con nombre fechado |
