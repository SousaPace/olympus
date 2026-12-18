# Problemas conocidos

| ID | Problema | Impacto | Mitigación actual | Solución propuesta |
|---|---|---|---|---|
| KI-01 | OLYMPUS (y ARGOS) leen la BD de ATLAS con el rol dueño `trazabilidad` | Una consulta mal escrita podría escribir en ATLAS | Las sesiones abren con `default_transaction_read_only=on` y OLYMPUS solo hace SELECT | Crear un rol `atlas_reader` con solo SELECT (requiere autorización; cambia la BD de ATLAS) |
| KI-02 | ATLAS y ARGOS siguen con identidades y matrices de roles propias | Un usuario creado en OLYMPUS todavía no puede entrar a ATLAS ni a ARGOS | La UI marca esos permisos como "solo declarado" | Contrato F2 (API_CONTRACTS §3) más vinculación `external_identity` |
| KI-03 | ~~No existe logotipo oficial~~ Resuelto 2026-12-10: logo recibido (docs/branding/source/olympus-logo-2026-12-10.png); el arte no incluye "by Orion Castings" | — | — | — |
| KI-04 | Las cuentas copiadas de ATLAS (2026-12-10: sousa, superadmin, captura.oly011 desactivada) tienen la contraseña COPIADA, no sincronizada; apellido "—" | Cambiar la contraseña en una app no la cambia en la otra | `scripts/import-atlas-users.ts`, vínculo en `external_identity` | F2: identidad única |
| KI-05 | ARGOS no tiene `/api/health` | Solo se sabe si responde HTTP, no si su BD o su colector funcionan | Se muestra como "Responde (sin endpoint de salud)" | Tarea a ARGOS (docs/AGENTS.md, T-ARG-1) |
| KI-06 | Hay 3 definiciones de turno sin reconciliar | Riesgo de metas y reportes inconsistentes | Ninguna (no es de OLYMPUS todavía) | Decisión P-05 y luego F4 |
| KI-07 | 276 de 416 números de parte están marcados para revisión en ATLAS, 0 tienen precio y todos los pasos de ruta están en `REVIEW_REQUIRED` | Calidad del catálogo real | Visible en el dashboard y con filtros en Números de parte | Limpieza del catálogo en F3, con el dueño |
| KI-08 | La pestaña "Sesiones" solo cubre OLYMPUS | No se pueden cerrar sesiones de ATLAS ni de ARGOS desde aquí | El texto de la pantalla lo dice | F2 |
| KI-09 | Las pruebas de UI usan el Chromium de Playwright, al que le faltan librerías del sistema en WSL | No hay e2e en `pnpm check` | La verificación manual con Playwright usa librerías extraídas localmente, no instaladas | Instalar `libnss3 libnspr4 libasound2t64` (requiere sudo) o correr las e2e en Windows |
| KI-10 | El repositorio `works/olympus` no tiene ningún commit | Si se pierde la carpeta, se pierde todo | — | Commit inicial con autorización del dueño (P-07) |
