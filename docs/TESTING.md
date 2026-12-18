# Pruebas

```
pnpm test               # todo (unitarias + integración)
pnpm test:unit          # src/**/*.test.ts, sin BD
pnpm test:integration   # tests/integration, contra olympus_test
pnpm check              # lint + typecheck + test
```

La integración **reconstruye `olympus_test` desde cero** en cada corrida (borra el schema y migra de nuevo) y se niega a tocar cualquier base cuyo nombre no termine en `_test`. Nunca toca `olympus` ni las bases de ATLAS.

## Cobertura actual (24 pruebas, todas pasan, 2026-12-10)

| Escenario del documento maestro | Prueba | Tipo |
|---|---|---|
| Crear un usuario y darle acceso solo a ATLAS | identity: "gives access exclusively to ATLAS" | Automatizada |
| Revocar el acceso y comprobar que ya no puede | ídem (revocación → NO_APP_ACCESS) | Automatizada |
| Impedir que un usuario se dé privilegios superiores | identity: "cannot grant more than they hold…" | Automatizada |
| Detectar una modificación concurrente | identity: "rejects an edit made on a stale version" | Automatizada |
| Registrar la auditoría de operaciones críticas e impedir que se edite o borre | identity: audit (2 pruebas) | Automatizada |
| Proteger al último administrador principal | identity: "protects the last active superadministrator" | Automatizada |
| Desactivar una cuenta revoca sus sesiones | identity: sessions | Automatizada |
| Freno de fuerza bruta | identity: "locks sign-in after 5 consecutive failures" | Automatizada |
| Precedencia de permisos (DENY, apps, archivados, vencimientos) | src/domain/authorization.test.ts | Unitaria |
| Un precio desconocido sigue siendo desconocido | src/ui/format.test.ts | Unitaria |
| Que la auditoría no contenga secretos | src/infrastructure/audit.test.ts | Unitaria |
| Recorrido completo en la UI: login, crear usuario, dar ATLAS, crear rol, asignar, simulador, suspender, historial, verificar la cadena, catálogo y vista de teléfono | Playwright (script manual; 22 capturas, 0 errores de consola) | Manual automatizada (no está en `pnpm check`, ver KI-09) |

## Escenarios pendientes (dependen de fases futuras)

Publicar una ruta sin alterar cargas históricas, renombrar una máquina, desactivar un producto con dependencias, Shop Orders, importaciones con errores, comportamiento de ATLAS y ARGOS si OLYMPUS cae, plano y agentes. No se declaran probados.
