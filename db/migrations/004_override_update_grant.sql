-- OLYMPUS · 004 replacing an individual permission exception is an upsert (INSERT … ON CONFLICT
-- DO UPDATE), which needs UPDATE. Found by tests/integration/identity.test.ts.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'olympus_app') THEN
    GRANT UPDATE ON user_permission_override TO olympus_app;
  END IF;
END $$;
