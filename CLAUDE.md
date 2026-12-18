# OLYMPUS — instrucciones para agentes

- Next.js 16: lee `node_modules/next/dist/docs/` antes de usar APIs que hayan cambiado (`proxy` reemplaza a `middleware`, `PageProps` y `LayoutProps` son globales, `params` y `searchParams` son Promises).
- Capas: `domain` (puro, sin framework ni BD; lo vigila ESLint) → `application` (authorize → parse → tx con auditoría) → `infrastructure` → `app` (solo transporte) y `ui`.
- Todo cambio administrativo: `authorize()` en el servidor, validación zod, `row_version` y `recordAudit()` **en la misma transacción**. Nada se borra físicamente.
- Migraciones: archivo nuevo en `db/migrations/NNN_*.sql`. Nunca edites uno ya aplicado (el migrador lo rechaza por checksum). Si hay tablas nuevas, dales permisos a `olympus_app`.
- Las pruebas de integración usan solo `olympus_test`. Nunca crees datos de prueba en `olympus` (la auditoría no se puede borrar).
- ATLAS y ARGOS: solo lectura. No escribas en sus BD ni edites sus repositorios desde aquí.
- No inventes reglas de negocio ni datos. Lo desconocido se muestra como desconocido (un precio null es «Desconocido», nunca $0).
- Los módulos sin implementar se muestran como pendientes (con su fase), nunca simulados.
