-- OLYMPUS · 002 initial registry: the three verified applications, their permission catalogs and
-- the protected SUPERADMIN system role. Values come from the Phase 0 audit (docs/MIGRATION_INVENTORY.md);
-- URLs are initial configuration, editable from Tecnología → Aplicaciones (never read from code).

INSERT INTO application (code, name, description, base_url, health_url, health_kind, environment,
                         integration_state, repository_path, notes, is_self) VALUES
  ('olympus', 'OLYMPUS', 'Administración, gobernanza y orquestación del ecosistema',
   'http://localhost:3002', 'http://localhost:3002/api/health', 'JSON_STATUS', 'development',
   'INTEGRATED', 'works/olympus', NULL, true),
  ('atlas', 'ATLAS', 'Trazabilidad e inventario de cargas de planta',
   'http://localhost:3001', 'http://localhost:3001/api/health', 'JSON_STATUS', 'development',
   'DECLARED', 'works/dashboard/.claude/worktrees/atlas',
   'Valida permisos con su propia matriz (src/domain/permissions.ts). Usuarios propios en app_user.', false),
  ('argos', 'ARGOS', 'Visualización y análisis de planta',
   'http://localhost:3000', 'http://localhost:3000/entrar', 'HTTP_REACHABILITY', 'development',
   'DECLARED', 'works/irl-tracking',
   'Sin endpoint de salud: solo se mide si responde HTTP. Login con usuarios de ATLAS (solo lectura).', false);

-- ── OLYMPUS: enforced by this application ──
INSERT INTO permission (key, application_id, module, action, label, risk, enforced, source_ref)
SELECT v.key, a.id, split_part(v.key, '.', 2), split_part(v.key, '.', 3), v.label, v.risk, true, 'olympus:src/domain/permissions.ts'
FROM application a, (VALUES
  ('olympus.dashboard.view', 'Ver el dashboard administrativo', 'LOW'),
  ('olympus.users.read', 'Consultar usuarios', 'LOW'),
  ('olympus.users.create', 'Crear usuarios', 'HIGH'),
  ('olympus.users.update', 'Editar datos de usuarios', 'MEDIUM'),
  ('olympus.users.disable', 'Activar, suspender y desactivar cuentas', 'HIGH'),
  ('olympus.users.reset_password', 'Restablecer contraseñas', 'HIGH'),
  ('olympus.users.assign_roles', 'Asignar y quitar roles a usuarios', 'CRITICAL'),
  ('olympus.users.grant_apps', 'Autorizar y revocar aplicaciones a usuarios', 'HIGH'),
  ('olympus.users.override_permissions', 'Excepciones individuales de permisos', 'CRITICAL'),
  ('olympus.sessions.read', 'Consultar sesiones activas', 'MEDIUM'),
  ('olympus.sessions.revoke', 'Cerrar sesiones remotamente', 'HIGH'),
  ('olympus.roles.read', 'Consultar roles', 'LOW'),
  ('olympus.roles.create', 'Crear y duplicar roles', 'HIGH'),
  ('olympus.roles.update', 'Editar nombre y descripción de roles', 'MEDIUM'),
  ('olympus.roles.archive', 'Archivar y restaurar roles', 'HIGH'),
  ('olympus.roles.manage_permissions', 'Cambiar los permisos de un rol', 'CRITICAL'),
  ('olympus.permissions.read', 'Consultar catálogo y matriz de permisos', 'LOW'),
  ('olympus.permissions.simulate', 'Simular permisos efectivos de un usuario', 'MEDIUM'),
  ('olympus.applications.read', 'Consultar el registro de aplicaciones', 'LOW'),
  ('olympus.applications.update', 'Editar configuración de aplicaciones', 'HIGH'),
  ('olympus.audit.read', 'Consultar la auditoría', 'MEDIUM'),
  ('olympus.audit.verify', 'Verificar la integridad de la cadena de auditoría', 'LOW'),
  ('olympus.products.read', 'Consultar el catálogo de números de parte', 'LOW')
) AS v(key, label, risk)
WHERE a.code = 'olympus';

-- ── ATLAS: declared only (verified in atlas src/domain/permissions.ts, 2026-12-10). ATLAS still
--    enforces its internal role matrix; granting these in OLYMPUS changes nothing in ATLAS yet. ──
INSERT INTO permission (key, application_id, module, action, label, risk, enforced, source_ref)
SELECT 'atlas.' || v.k, a.id, split_part(v.k, '.', 1), split_part(v.k, '.', 2), v.label, v.risk, false,
       'atlas:src/domain/permissions.ts'
FROM application a, (VALUES
  ('load.view', 'Consultar cargas', 'LOW'),
  ('load.create', 'Crear cargas', 'HIGH'),
  ('ticket.print', 'Imprimir o reimprimir tickets', 'MEDIUM'),
  ('cycle.confirm', 'Confirmar conteo (sello Cycle Counter)', 'HIGH'),
  ('cycle.changeQuantity', 'Cambiar cantidad', 'HIGH'),
  ('cycle.cancel', 'Cancelar validación', 'MEDIUM'),
  ('quantity.resolveIncrease', 'Aprobar o rechazar aumentos de cantidad', 'CRITICAL'),
  ('quality.seal', 'Dar sello de Calidad', 'HIGH'),
  ('load.move', 'Mover cargas', 'MEDIUM'),
  ('hold.place', 'Colocar HOLD', 'MEDIUM'),
  ('hold.release', 'Liberar HOLD', 'HIGH'),
  ('warehouse.enter', 'Dar entrada a almacén', 'HIGH'),
  ('load.link', 'Enlazar cargas', 'HIGH'),
  ('rework.start', 'Solicitar o autorizar retrabajo', 'HIGH'),
  ('scrap.record', 'Registrar scrap', 'HIGH'),
  ('hold.resolveToScrap', 'Resolver un HOLD mandando a scrap', 'HIGH'),
  ('shipment.manage', 'Crear y cerrar embarques', 'HIGH'),
  ('return.register', 'Registrar devoluciones', 'HIGH'),
  ('return.disposition', 'Decidir la disposición de devoluciones', 'HIGH'),
  ('pn.correct', 'Corregir número de parte', 'CRITICAL'),
  ('admin.view', 'Ver administración', 'LOW'),
  ('stats.view', 'Ver estadísticas', 'LOW'),
  ('config.manage', 'Cambiar configuración', 'CRITICAL')
) AS v(k, label, risk)
WHERE a.code = 'atlas';

-- ── ARGOS: declared only (verified in irl-tracking src/auth/permissions.ts, 2026-12-10).
--    Viewing in ARGOS needs no login by the owner's decision; only these actions are gated. ──
INSERT INTO permission (key, application_id, module, action, label, risk, enforced, source_ref)
SELECT 'argos.' || v.k, a.id, split_part(v.k, '.', 1), split_part(v.k, '.', 2), v.label, v.risk, false,
       'argos:src/auth/permissions.ts'
FROM application a, (VALUES
  ('warehouse.edit', 'Capturar cajas del almacén FG', 'MEDIUM'),
  ('planner.edit', 'Cambiar la planeación de máquinas', 'HIGH'),
  ('layout.edit', 'Editar el plano de planta', 'HIGH'),
  ('attendance.view', 'Ver asistencia (dato personal)', 'HIGH')
) AS v(k, label, risk)
WHERE a.code = 'argos';

INSERT INTO role (code, name, description, is_system) VALUES
  ('SUPERADMIN', 'Superadministrador',
   'Rol de sistema protegido: todos los permisos de todas las aplicaciones registradas. No se edita ni se archiva.',
   true);
