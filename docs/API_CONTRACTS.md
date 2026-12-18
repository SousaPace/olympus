# Contratos de integración

Los contratos marcados como **Propuesta** no existen todavía. Sirven para que ATLAS y ARGOS puedan planear su parte.

## 1. Salud — `GET /api/health` (implementado)

Sin autenticación y sin datos sensibles.

```json
200 {"status":"ok","db":"ok","app":"olympus","version":"0.1.0"}
503 {"status":"degraded","db":"down","app":"olympus","version":"0.1.0"}
```

ATLAS ya expone el mismo contrato (`JSON_STATUS`). ARGOS no tiene endpoint de salud, así que OLYMPUS solo mide si responde HTTP (`HTTP_REACHABILITY`) y lo muestra así. **Tarea para ARGOS:** exponer `/api/health` con este contrato.

## 2. Lectura del catálogo de ATLAS (implementado, provisional)

OLYMPUS lee `trazabilidad_real` directamente en modo de solo lectura (`src/application/products.ts`). Es temporal: el contrato objetivo es el §4.

## 3. Autorización centralizada — `POST /api/v1/authz/check` (Propuesta, F2)

Permite que ATLAS y ARGOS dejen de tener su matriz de roles en código.

```
POST /api/v1/authz/check
Authorization: Bearer <token de cuenta de servicio de la app>
{"subject":{"application":"atlas","externalUserId":"<app_user.id de ATLAS>"},"permissions":["atlas.load.create"]}
→ 200 {"decisions":{"atlas.load.create":{"allowed":false,"reason":"NO_APP_ACCESS"}},"policyVersion":42,"ttlSeconds":60}
```

- La identidad de la app es una cuenta de servicio (`app_user.is_service_account`) con un token rotativo.
- `external_identity` relaciona el usuario de ATLAS o ARGOS con la identidad central. Nunca se vincula automáticamente por nombre.
- **Resiliencia:** la app guarda en caché la última respuesta durante `ttlSeconds`. Si OLYMPUS no responde, las operaciones rutinarias ya verificadas continúan hasta el TTL, y las privilegiadas fallan de forma segura. La política exacta (TTL por criticidad) está pendiente de autorización (DECISIONS, pendiente P-03).
- **Alternativa evaluada:** un snapshot publicado de la política (`GET /api/v1/authz/policy?since=N`) que la app evalúa localmente con la misma función `decide`. Así no hay dependencia por request. Se recomienda para ATLAS en piso.

## 4. Catálogo maestro (Propuesta, F3)

`GET /api/v1/products?updatedSince=` y `GET /api/v1/products/{id}`, con paginación por cursor. Los cambios se hacen en ATLAS (fuente oficial) hasta que se decida mover la propiedad. Cuando OLYMPUS escriba, lo hará llamando a los servicios de dominio de ATLAS (`POST atlas/api/v1/admin/products/...`), no con SQL.

## 5. Eventos (Propuesta)

`user.disabled`, `permissions.updated`, `product.updated`, `route.published` y `plant_layout.published`. El transporte inicial propuesto es una tabla outbox en OLYMPUS, consultada por cada app (sin broker nuevo). Todos los eventos son idempotentes por `event_id` y van ordenados por `seq`.

## Reglas comunes (para todo v1)

- Versión en la ruta (`/api/v1`). Los cambios incompatibles van a `/v2`.
- Errores: `{error:{code,message}}` con los códigos de `DomainError`.
- Las escrituras aceptan `Idempotency-Key`.
- Concurrencia: `row_version`, que se envía en `If-Match`.

## 6. Configuración de ATLAS operada desde OLYMPUS — `POST {atlas}/api/v1/admin/config/{command}` (OLYMPUS listo; lado ATLAS = OLY-019)

Decisión del dueño (2026-12-10): toda la Configuración de ATLAS pasa a OLYMPUS. Primero se migra y verifica, después se quita de ATLAS, pestaña por pestaña.

- **{command}**: la misma lista cerrada que la server action de ATLAS (`COMMANDS`). OLYMPUS solo envía los de `ATLAS_COMMANDS` (src/application/atlas-config.ts). Usuarios quedan fuera hasta F2 (identidad única).
- `Authorization: Bearer <ATLAS_ADMIN_TOKEN>`. OLYMPUS guarda el token; ATLAS solo guarda su SHA-256 (`OLYMPUS_SERVICE_TOKEN_SHA256`).
- `X-Olympus-Actor: <app_user.id de ATLAS>`, tomado de `external_identity`. ATLAS resuelve ese usuario y aplica su `config.manage`.
- Cuerpo: `{ input: {...payload del formulario de ATLAS, clientActionId}, olympus: { userId, username, requestId } }`.
- Respuesta: `{ok:true,data}` o `{ok:false,error:{code,message}}`.
- Doble autorización: OLYMPUS exige `atlas.config.manage` a su usuario, y ATLAS exige `config.manage` a la cuenta vinculada.
- Doble auditoría: `audit_log` de ATLAS (con `metadata.olympus`) y `audit_event` de OLYMPUS (`ATLAS_<command>`, también los fallidos).
- Si no hay respuesta: se reporta "no confirmado" y nunca como éxito. Reintentar con el mismo `clientActionId` no duplica el cambio.
