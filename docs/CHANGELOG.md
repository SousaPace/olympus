# Changelog

## 0.1.0 — 2026-12-10 · Hito 1 (fundación)

- Proyecto Next 16 en `works/olympus`, puerto 3002, con el kit visual de ATLAS y ARGOS.
- BD `olympus` con las migraciones 001–004: aplicaciones, catálogo de permisos (OLYMPUS 23, ATLAS 23 y ARGOS 4 declarados), roles, identidades, sesiones y auditoría encadenada append-only.
- Inicio de sesión, cambio obligatorio de la contraseña temporal y cierre de sesión.
- Usuarios: alta, edición, suspensión, desactivación, reactivación, restablecimiento de contraseña, roles, aplicaciones, excepciones individuales, sesiones e historial.
- Roles: alta, copia, edición, editor de permisos con anti-escalamiento, archivo y restauración.
- Matriz de permisos y simulador de permisos efectivos.
- Registro de aplicaciones, con salud medida en vivo (sin estados simulados).
- Auditoría: búsqueda, filtros, valores antes y después, y verificación de integridad.
- Números de parte: consulta de solo lectura de ATLAS (416 PN), con filtros de datos incompletos y ficha con precios, rutas y cargas.
- 24 pruebas automatizadas y documentación inicial.
- Corrección: el permiso UPDATE sobre `user_permission_override` faltaba en el rol de ejecución (migración 004, detectado por las pruebas).
- Logo oficial de OLYMPUS (login, encabezado e ícono).
- `pnpm users:import-atlas`: copia única e idempotente de las cuentas de ATLAS (con hash de contraseña, rol SUPERADMIN → SUPERADMIN y vínculo `external_identity`). Ejecutada el 2026-12-10 a pedido del dueño: se importaron 3 cuentas.
