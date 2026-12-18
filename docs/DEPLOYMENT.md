# Despliegue y entorno

## Desarrollo (esta PC, WSL)

1. Postgres local (el mismo servidor que ATLAS y ARGOS). Bases `olympus` y `olympus_test`, con los roles `olympus_owner` (migraciones) y `olympus_app` (ejecución).
2. Crear `.env` con estas variables (sin valores en este documento):
   `DATABASE_URL` (olympus_app), `MIGRATE_DATABASE_URL` (olympus_owner), `TEST_DATABASE_URL`, `TEST_MIGRATE_DATABASE_URL`, `SESSION_SECRET` (≥ 32 caracteres aleatorios), `ATLAS_DATABASE_URL` (solo lectura; ver KI-01) y `OLYMPUS_ENV`.
3. Ejecutar `pnpm install`, luego `pnpm db:migrate` y después `pnpm user:bootstrap …` (solo la primera vez).
4. `pnpm dev` sirve en http://localhost:3002. En /mnt/c los cambios no recargan solos: reinicia el servidor o usa `NEXT_WATCH_POLL_MS=1000`.

## Producción

**No desplegado.** El despliegue al servidor de planta (10.80.60.16) requiere autorización del dueño y de IT: puerto, servicio de Windows o WSL, respaldo de la BD y HTTPS. No se abrió ningún puerto ni reenviador.

## Respaldo

La BD `olympus` todavía no tiene un respaldo programado. Debe incluirse en la política de respaldos antes de que haya datos reales.
