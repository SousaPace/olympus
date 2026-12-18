-- OLYMPUS · 003 least privilege for the runtime role. Migrations run as the owner
-- (MIGRATE_DATABASE_URL); the app runs as olympus_app (DATABASE_URL): no DDL, no TRUNCATE,
-- no UPDATE/DELETE on the audit trail, no DELETE on administrative tables.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'olympus_app') THEN
    GRANT SELECT, INSERT, UPDATE ON application, permission, role, app_user, user_session TO olympus_app;
    GRANT SELECT, INSERT, DELETE ON role_permission, user_application, user_role, user_permission_override,
                                     external_identity TO olympus_app;
    GRANT SELECT, INSERT ON audit_event TO olympus_app;
    GRANT USAGE ON SEQUENCE audit_event_id_seq TO olympus_app;
    GRANT SELECT ON schema_migrations TO olympus_app;
  END IF;
END $$;
