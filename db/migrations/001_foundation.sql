-- OLYMPUS · 001 foundation: applications, permission catalog, roles, identities, sessions, audit.
-- Conventions: snake_case, uuid PKs, timestamptz set by the server (connection in UTC),
-- optimistic concurrency with row_version, nothing administrative is ever physically deleted.

-- ───────────────────────── applications ─────────────────────────
CREATE TABLE application (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code              text NOT NULL UNIQUE CHECK (code ~ '^[a-z][a-z0-9_]{1,30}$'),
  name              text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 80),
  description       text,
  -- NULL = not configured (never a guessed address).
  base_url          text CHECK (base_url IS NULL OR base_url ~ '^https?://'),
  health_url        text CHECK (health_url IS NULL OR health_url ~ '^https?://'),
  -- How the health endpoint answers: JSON {status} contract, or plain HTTP reachability only.
  health_kind       text NOT NULL DEFAULT 'NONE' CHECK (health_kind IN ('NONE', 'JSON_STATUS', 'HTTP_REACHABILITY')),
  environment       text NOT NULL DEFAULT 'development' CHECK (environment IN ('development', 'test', 'production')),
  status            text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'RETIRED')),
  -- What OLYMPUS really controls in that app today.
  integration_state text NOT NULL DEFAULT 'NOT_INTEGRATED'
                    CHECK (integration_state IN ('NOT_INTEGRATED', 'DECLARED', 'READ_ONLY', 'INTEGRATED')),
  repository_path   text,
  notes             text,
  is_self           boolean NOT NULL DEFAULT false,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  row_version       integer NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX application_single_self ON application (is_self) WHERE is_self;

-- ───────────────────────── permission catalog ─────────────────────────
-- Key = <application>.<module>.<action>. Declared by each application (contract), not invented here.
CREATE TABLE permission (
  key            text PRIMARY KEY CHECK (key ~ '^[a-z][a-z0-9_]*\.[a-z][a-zA-Z0-9_]*\.[a-z][a-zA-Z0-9_]*$'),
  application_id uuid NOT NULL REFERENCES application (id),
  module         text NOT NULL,
  action         text NOT NULL,
  label          text NOT NULL,
  description    text,
  risk           text NOT NULL CHECK (risk IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  -- true = the owning application checks this permission against OLYMPUS today.
  -- false = declared for the catalog/matrix only; the app still enforces its own internal matrix.
  enforced       boolean NOT NULL,
  source_ref     text,
  active         boolean NOT NULL DEFAULT true,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX permission_app_module ON permission (application_id, module);

-- ───────────────────────── roles ─────────────────────────
CREATE TABLE role (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code        text NOT NULL UNIQUE CHECK (code ~ '^[A-Z][A-Z0-9_]{1,40}$'),
  name        text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 80),
  description text,
  -- System roles are protected: their permissions are defined by code, not editable, not archivable.
  is_system   boolean NOT NULL DEFAULT false,
  status      text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ARCHIVED')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  row_version integer NOT NULL DEFAULT 1
);

CREATE TABLE role_permission (
  role_id        uuid NOT NULL REFERENCES role (id),
  permission_key text NOT NULL REFERENCES permission (key),
  granted_at     timestamptz NOT NULL DEFAULT now(),
  granted_by     uuid,
  PRIMARY KEY (role_id, permission_key)
);

-- ───────────────────────── identities ─────────────────────────
CREATE TABLE app_user (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username             text NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9._-]{3,40}$'),
  employee_number      text UNIQUE CHECK (employee_number IS NULL OR length(trim(employee_number)) BETWEEN 1 AND 30),
  first_name           text NOT NULL CHECK (length(trim(first_name)) BETWEEN 1 AND 80),
  last_name            text NOT NULL CHECK (length(trim(last_name)) BETWEEN 1 AND 120),
  email                text CHECK (email IS NULL OR email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  -- Free text until the plant/area catalogs exist (Phase 3/5); then they become references.
  department           text,
  job_title            text,
  status               text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED', 'DISABLED')),
  status_reason        text,
  -- scrypt$N$r$p$salt$hash (same format as ATLAS). NULL = cannot sign in.
  password_hash        text,
  must_change_password boolean NOT NULL DEFAULT true,
  password_changed_at  timestamptz,
  is_service_account   boolean NOT NULL DEFAULT false,
  last_login_at        timestamptz,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  row_version          integer NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX app_user_email_unique ON app_user (lower(email)) WHERE email IS NOT NULL;

-- Applications a person may use. Without access to an app, no role grants anything in it.
CREATE TABLE user_application (
  user_id        uuid NOT NULL REFERENCES app_user (id),
  application_id uuid NOT NULL REFERENCES application (id),
  granted_at     timestamptz NOT NULL DEFAULT now(),
  granted_by     uuid,
  PRIMARY KEY (user_id, application_id)
);

CREATE TABLE user_role (
  user_id     uuid NOT NULL REFERENCES app_user (id),
  role_id     uuid NOT NULL REFERENCES role (id),
  assigned_at timestamptz NOT NULL DEFAULT now(),
  assigned_by uuid,
  PRIMARY KEY (user_id, role_id)
);

-- Individual exceptions. Precedence (docs/PERMISSIONS.md): DENY > missing app access > GRANT/role.
CREATE TABLE user_permission_override (
  user_id        uuid NOT NULL REFERENCES app_user (id),
  permission_key text NOT NULL REFERENCES permission (key),
  effect         text NOT NULL CHECK (effect IN ('GRANT', 'DENY')),
  reason         text NOT NULL CHECK (length(trim(reason)) >= 3),
  expires_at     timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  created_by     uuid,
  PRIMARY KEY (user_id, permission_key)
);

-- Historical identities in other apps (ATLAS app_user.id, …). Never merged automatically.
CREATE TABLE external_identity (
  user_id        uuid NOT NULL REFERENCES app_user (id),
  application_id uuid NOT NULL REFERENCES application (id),
  external_id    text NOT NULL,
  external_username text,
  linked_at      timestamptz NOT NULL DEFAULT now(),
  linked_by      uuid,
  PRIMARY KEY (application_id, external_id)
);

-- ───────────────────────── sessions ─────────────────────────
CREATE TABLE user_session (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash     text NOT NULL UNIQUE, -- HMAC-SHA256 of the cookie token; the token itself is never stored
  user_id        uuid NOT NULL REFERENCES app_user (id),
  created_at     timestamptz NOT NULL DEFAULT now(),
  last_seen_at   timestamptz NOT NULL DEFAULT now(),
  expires_at     timestamptz NOT NULL,
  revoked_at     timestamptz,
  revoked_reason text,
  revoked_by     uuid,
  user_agent     text,
  ip             text
);
CREATE INDEX user_session_user ON user_session (user_id) WHERE revoked_at IS NULL;

-- ───────────────────────── audit ─────────────────────────
-- Append-only, hash-chained. Written in the SAME transaction as the change it describes, so an
-- administrative change without its audit event cannot commit.
CREATE TABLE audit_event (
  id             bigserial PRIMARY KEY,
  event_id       uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  chain_seq      bigint NOT NULL UNIQUE,
  occurred_at    timestamptz NOT NULL DEFAULT now(),
  actor_type     text NOT NULL CHECK (actor_type IN ('USER', 'SERVICE', 'SYSTEM', 'ANONYMOUS')),
  actor_user_id  uuid,
  actor_username text,
  application    text NOT NULL DEFAULT 'olympus',
  entity_type    text NOT NULL,
  entity_id      text,
  action         text NOT NULL,
  result         text NOT NULL CHECK (result IN ('SUCCESS', 'DENIED', 'FAILED')),
  reason         text,
  before         jsonb,
  after          jsonb,
  metadata       jsonb,
  request_id     text,
  session_id     uuid,
  correlation_id text,
  ip             text,
  user_agent     text,
  prev_hash      text,
  hash           text NOT NULL
);
CREATE INDEX audit_event_entity ON audit_event (entity_type, entity_id);
CREATE INDEX audit_event_time ON audit_event (occurred_at DESC);
CREATE INDEX audit_event_actor ON audit_event (actor_user_id, occurred_at DESC);

CREATE FUNCTION audit_event_hash_input(e audit_event) RETURNS text AS $$
  SELECT concat_ws('|', e.chain_seq, e.event_id, to_char(e.occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US'),
    e.actor_type, e.actor_user_id, e.actor_username, e.application, e.entity_type, e.entity_id, e.action,
    e.result, e.reason, e.before::text, e.after::text, e.metadata::text, e.request_id, e.session_id,
    e.correlation_id, e.prev_hash)
$$ LANGUAGE sql IMMUTABLE;

-- Serializes writers (transaction advisory lock) so chain_seq/prev_hash form one unbroken chain.
CREATE FUNCTION audit_event_chain() RETURNS trigger AS $$
DECLARE last audit_event%ROWTYPE;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('olympus.audit_event'));
  SELECT * INTO last FROM audit_event ORDER BY chain_seq DESC LIMIT 1;
  NEW.chain_seq := COALESCE(last.chain_seq, 0) + 1;
  NEW.prev_hash := last.hash;
  NEW.occurred_at := now();
  NEW.hash := encode(sha256(convert_to(audit_event_hash_input(NEW), 'UTF8')), 'hex');
  RETURN NEW;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER audit_event_chain BEFORE INSERT ON audit_event FOR EACH ROW EXECUTE FUNCTION audit_event_chain();

CREATE FUNCTION forbid_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION '% is append-only: % is not allowed', TG_TABLE_NAME, TG_OP;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER audit_event_no_update BEFORE UPDATE OR DELETE ON audit_event FOR EACH ROW EXECUTE FUNCTION forbid_mutation();
CREATE TRIGGER audit_event_no_truncate BEFORE TRUNCATE ON audit_event FOR EACH STATEMENT EXECUTE FUNCTION forbid_mutation();

-- Returns the first chain_seq whose hash does not match (NULL = chain intact).
CREATE FUNCTION audit_verify_chain() RETURNS bigint AS $$
DECLARE e audit_event; prev text := NULL; expected_seq bigint := 1;
BEGIN
  FOR e IN SELECT * FROM audit_event ORDER BY chain_seq LOOP
    IF e.chain_seq <> expected_seq OR e.prev_hash IS DISTINCT FROM prev
       OR e.hash <> encode(sha256(convert_to(audit_event_hash_input(e), 'UTF8')), 'hex') THEN
      RETURN e.chain_seq;
    END IF;
    prev := e.hash;
    expected_seq := expected_seq + 1;
  END LOOP;
  RETURN NULL;
END $$ LANGUAGE plpgsql STABLE;

-- Administrative rows are never physically deleted (deactivate / archive instead).
CREATE TRIGGER app_user_no_delete BEFORE DELETE ON app_user FOR EACH ROW EXECUTE FUNCTION forbid_mutation();
CREATE TRIGGER role_no_delete BEFORE DELETE ON role FOR EACH ROW EXECUTE FUNCTION forbid_mutation();
CREATE TRIGGER application_no_delete BEFORE DELETE ON application FOR EACH ROW EXECUTE FUNCTION forbid_mutation();
CREATE TRIGGER permission_no_delete BEFORE DELETE ON permission FOR EACH ROW EXECUTE FUNCTION forbid_mutation();
CREATE TRIGGER user_session_no_delete BEFORE DELETE ON user_session FOR EACH ROW EXECUTE FUNCTION forbid_mutation();
