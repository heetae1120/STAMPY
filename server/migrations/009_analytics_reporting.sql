-- Phase 07: analytics permissions, cost records, reward budgets, cost snapshots on redemptions,
-- generated report snapshots and export/download history. Metrics are always computed from source records;
-- nothing here stores a pre-computed KPI that could drift from the data.

-- New admin permissions are appended to existing roles (004 stays untouched).
UPDATE admin_roles SET permissions = permissions || ARRAY['analytics.read','analytics.export','cost.read','cost.manage','report.read']
  WHERE id = 'SUPER_ADMIN';
UPDATE admin_roles SET permissions = permissions || ARRAY['analytics.read','analytics.export','report.read'] WHERE id = 'OPERATIONS_MANAGER';
UPDATE admin_roles SET permissions = permissions || ARRAY['analytics.read'] WHERE id = 'CAMPAIGN_MANAGER';
UPDATE admin_roles SET permissions = permissions || ARRAY['analytics.read','cost.read','cost.manage'] WHERE id = 'REWARD_MANAGER';
UPDATE admin_roles SET permissions = permissions || ARRAY['analytics.read','analytics.export','report.read'] WHERE id = 'ANALYST';

-- Costs a business records for its own campaign. Always self-reported; corrections are new rows.
CREATE TABLE campaign_cost_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES campaigns(id),
  organization_id text NOT NULL REFERENCES organizations(id),
  category text NOT NULL CHECK (category IN ('product','operation','other')),
  basis text NOT NULL CHECK (basis IN ('estimated','actual')),
  amount bigint NOT NULL CHECK (amount <> 0 AND amount BETWEEN -1000000000 AND 1000000000),
  memo text NOT NULL DEFAULT '' CHECK (length(memo) <= 300),
  idempotency_key text NOT NULL UNIQUE CHECK (length(idempotency_key) BETWEEN 8 AND 80),
  created_by text NOT NULL REFERENCES accounts(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX campaign_cost_campaign ON campaign_cost_records(campaign_id, created_at);

-- Internal reward operating costs (STAMPY side). Visible only with cost.read.
CREATE TABLE operational_cost_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  month date NOT NULL CHECK (extract(day FROM month) = 1),
  category text NOT NULL CHECK (category IN ('product','shipping','packaging','other')),
  payer text NOT NULL CHECK (payer IN ('stampy','brand','partner')),
  basis text NOT NULL CHECK (basis IN ('estimated','actual')),
  amount bigint NOT NULL CHECK (amount <> 0 AND amount BETWEEN -1000000000 AND 1000000000),
  reward_item_id text REFERENCES reward_items(id),
  memo text NOT NULL DEFAULT '' CHECK (length(memo) <= 300),
  idempotency_key text NOT NULL UNIQUE CHECK (length(idempotency_key) BETWEEN 8 AND 80),
  created_by text NOT NULL REFERENCES accounts(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX operational_cost_month ON operational_cost_records(month);

CREATE TABLE reward_budgets (
  month date PRIMARY KEY CHECK (extract(day FROM month) = 1),
  amount bigint NOT NULL CHECK (amount BETWEEN 0 AND 1000000000),
  version int NOT NULL DEFAULT 1,
  updated_by text NOT NULL REFERENCES accounts(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE reward_budget_versions (
  month date NOT NULL, version int NOT NULL, amount bigint NOT NULL, reason text NOT NULL,
  actor_id text NOT NULL REFERENCES accounts(id), created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (month, version)
);

-- Unit cost is internal. Each redemption keeps the unit cost at request time so later price changes are not retroactive.
ALTER TABLE reward_items ADD COLUMN unit_cost int CHECK (unit_cost IS NULL OR unit_cost BETWEEN 0 AND 10000000);
ALTER TABLE reward_redemptions ADD COLUMN unit_cost int CHECK (unit_cost IS NULL OR unit_cost >= 0);

-- Report snapshots: the numbers, definitions and data time a report was generated from.
CREATE TABLE generated_reports (
  id uuid PRIMARY KEY,
  organization_id text NOT NULL REFERENCES organizations(id),
  campaign_ids uuid[] NOT NULL,
  kind text NOT NULL CHECK (kind IN ('interim','final','period','comparison')),
  params jsonb NOT NULL,
  metric_version text NOT NULL,
  data_as_of timestamptz NOT NULL,
  snapshot jsonb NOT NULL,
  created_by text NOT NULL REFERENCES accounts(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX generated_reports_org ON generated_reports(organization_id, created_at DESC);
CREATE TABLE report_renders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES generated_reports(id),
  format text NOT NULL CHECK (format = 'pdf'),
  status text NOT NULL CHECK (status IN ('ready','failed')),
  bytes bytea,
  error text,
  created_by text REFERENCES accounts(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((status = 'ready') = (bytes IS NOT NULL))
);
CREATE INDEX report_renders_report ON report_renders(report_id, created_at DESC);
CREATE TABLE report_download_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES generated_reports(id),
  format text NOT NULL CHECK (format IN ('pdf','csv')),
  actor_id text NOT NULL REFERENCES accounts(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE analytics_export_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id text NOT NULL REFERENCES accounts(id),
  scope text NOT NULL CHECK (scope IN ('business','reviewer','admin')),
  organization_id text REFERENCES organizations(id),
  dataset text NOT NULL,
  params jsonb NOT NULL,
  rows int NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX analytics_export_actor ON analytics_export_events(actor_id, created_at DESC);

-- Event-time indexes used by period queries.
CREATE INDEX applications_created ON applications(created_at);
CREATE INDEX review_decisions_created ON review_decisions(created_at);
CREATE INDEX review_submissions_submitted ON review_submissions(submitted_at);
CREATE INDEX campaigns_org_created ON campaigns(organization_id, created_at);

CREATE TRIGGER campaign_cost_records_append_only BEFORE UPDATE OR DELETE ON campaign_cost_records FOR EACH ROW EXECUTE FUNCTION stampy_append_only();
CREATE TRIGGER operational_cost_records_append_only BEFORE UPDATE OR DELETE ON operational_cost_records FOR EACH ROW EXECUTE FUNCTION stampy_append_only();
CREATE TRIGGER reward_budget_versions_append_only BEFORE UPDATE OR DELETE ON reward_budget_versions FOR EACH ROW EXECUTE FUNCTION stampy_append_only();
CREATE TRIGGER generated_reports_append_only BEFORE UPDATE OR DELETE ON generated_reports FOR EACH ROW EXECUTE FUNCTION stampy_append_only();
CREATE TRIGGER report_renders_append_only BEFORE UPDATE OR DELETE ON report_renders FOR EACH ROW EXECUTE FUNCTION stampy_append_only();
CREATE TRIGGER report_download_events_append_only BEFORE UPDATE OR DELETE ON report_download_events FOR EACH ROW EXECUTE FUNCTION stampy_append_only();
CREATE TRIGGER analytics_export_events_append_only BEFORE UPDATE OR DELETE ON analytics_export_events FOR EACH ROW EXECUTE FUNCTION stampy_append_only();
