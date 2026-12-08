-- Phase 06-D: content management (plain-text blocks only, versioned, published snapshots) and
-- whitelisted platform settings with an append-only change history.
CREATE TABLE cms_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('notice','faq','banner','policy')),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]{2,80}$'),
  audience text NOT NULL DEFAULT 'all' CHECK (audience IN ('all','reviewer','business')),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  body jsonb NOT NULL CHECK (jsonb_typeof(body) = 'array'),
  link_url text,
  sort_order int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  version int NOT NULL DEFAULT 1,
  published jsonb,
  published_version int,
  published_at timestamptz,
  publish_until timestamptz,
  created_by text NOT NULL REFERENCES accounts(id),
  updated_by text NOT NULL REFERENCES accounts(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((status = 'published') = (published IS NOT NULL))
);
CREATE INDEX cms_entries_public ON cms_entries(kind, status, sort_order);
CREATE TABLE cms_entry_versions (
  entry_id uuid NOT NULL REFERENCES cms_entries(id),
  version int NOT NULL,
  snapshot jsonb NOT NULL,
  actor_id text NOT NULL REFERENCES accounts(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (entry_id, version)
);

CREATE TABLE platform_settings (
  key text PRIMARY KEY CHECK (key ~ '^[a-z_]+\.[a-z_]+$'),
  value jsonb NOT NULL,
  version int NOT NULL DEFAULT 1,
  updated_by text REFERENCES accounts(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE platform_setting_versions (
  key text NOT NULL REFERENCES platform_settings(key),
  version int NOT NULL,
  value jsonb NOT NULL,
  reason text NOT NULL,
  actor_id text REFERENCES accounts(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (key, version)
);
INSERT INTO platform_settings(key,value) VALUES
  ('inbox.stale_hours','48'),
  ('reward.redemption_enabled','true'),
  ('reward.low_stock_threshold','3'),
  ('support.reply_target_hours','24');
INSERT INTO platform_setting_versions(key,version,value,reason)
  SELECT key, version, value, '초기값' FROM platform_settings;

CREATE TRIGGER cms_entry_versions_append_only BEFORE UPDATE OR DELETE ON cms_entry_versions
  FOR EACH ROW EXECUTE FUNCTION stampy_append_only();
CREATE TRIGGER platform_setting_versions_append_only BEFORE UPDATE OR DELETE ON platform_setting_versions
  FOR EACH ROW EXECUTE FUNCTION stampy_append_only();
