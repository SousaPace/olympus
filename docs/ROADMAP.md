# Roadmap y plan de migración

Cada fase se considera terminada solo con interfaz funcional, persistencia real, autorización en servidor, auditoría, pruebas y documentación. La configuración de ATLAS y ARGOS **no se retira** hasta la F9.

| Fase | Contenido | Estado |
|---|---|---|
| F0 Auditoría | Inventario (MIGRATION_INVENTORY), propiedad de datos (DATA_OWNERSHIP), integraciones (INTEGRATIONS) y briefings verificados | **Hecho** 2026-12-10 |
| F1 Fundación | Proyecto, BD y migraciones, layout y navegación, registro de aplicaciones con salud medida, usuarios, roles, permisos, simulador, sesiones, auditoría encadenada, catálogo de números de parte en solo lectura, pruebas y docs | **Hecho** 2026-12-10 (ver CHANGELOG; lo pendiente está en KNOWN_ISSUES) |
| F2 Identidad del ecosistema | Contrato de autorización (API_CONTRACTS §3), cuentas de servicio, vinculación de usuarios de ATLAS y ARGOS (`external_identity`, sin fusión automática), integración de ATLAS y luego de ARGOS, y SSO | Pendiente. Requiere P-03 |
| F3 Catálogos maestros | Edición de números de parte, precios con historial y vigencias, procesos, motivos, máquinas, importación y exportación (dry-run), buscador universal | Pendiente |
| F4 Producción | Editor de rutas versionado (borrador → validar → diff → impacto → publicar), Shop Orders, moldes, metas, turnos y calendarios | Pendiente. Requiere P-05 |
| F5 Planta | Estructura jerárquica y editor de plano migrado desde ARGOS, con publicación versionada | Pendiente |
| F6 Adm. operativa | Consulta de cargas e inventario, correcciones compensatorias a través de servicios de ATLAS, etiquetas | Pendiente |
| F7 Tecnología | Integraciones, dispositivos, parámetros y feature flags, monitoreo, respaldos, calidad de datos y notificaciones | Pendiente |
| F8 Orquestación IA | Bandeja, tareas, agentes y memoria (hoy esto corre fuera de la app, en `olympus/REGISTRO.md`) | Pendiente |
| F9 Desacoplamiento | Comparar y conciliar, cambiar la fuente administrativa, bloquear las escrituras viejas y retirar pantallas duplicadas | Pendiente |

## Estrategia por módulo (aplica desde F3)

1. **Leer:** OLYMPUS muestra el dato de la app dueña en solo lectura. Así está hoy el catálogo de números de parte.
2. **Escribir a través de la app dueña:** OLYMPUS llama a un endpoint administrativo versionado de la app dueña, que ejecuta sus reglas de dominio y su auditoría. La pantalla vieja sigue funcionando, con concurrencia por `row_version` compartida.
3. **Cambio de propiedad** (solo si conviene): migración de datos explícita y autorizada, con conciliación y reversión documentada.
4. **Retiro:** la pantalla vieja pasa a solo lectura y luego se elimina, solo después de verificar sus dependencias.

**Reversión:** en el paso 2, basta con desactivar la pantalla de OLYMPUS, porque la app dueña nunca dejó de ser la fuente. En el paso 3 se requiere un plan específico, con aprobación.

## Siguiente paso recomendado

**F2, empezando por ATLAS.** Mientras ATLAS y ARGOS no consulten a OLYMPUS, los usuarios y roles de OLYMPUS solo gobiernan OLYMPUS. Requiere la decisión P-03 y una tarea coordinada con ATLAS (docs/AGENTS.md).
