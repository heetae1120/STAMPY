-- Phase 06-C: idempotent stamp adjustments, the minimal reward core Phase 05 did not deliver
-- (catalog, inventory, redemption, cancellation refunds), internal support notes and disputes.
-- Balances are never stored: they are always the sum of stamp_ledger rows.

CREATE TABLE stamp_adjustments (
  idempotency_key text PRIMARY KEY CHECK (length(idempotency_key) BETWEEN 8 AND 80),
  ledger_entry_id uuid NOT NULL UNIQUE REFERENCES stamp_ledger(id),
  actor_id text NOT NULL REFERENCES accounts(id),
  account_id text NOT NULL REFERENCES stamp_wallets(account_id),
  amount int NOT NULL CHECK (amount <> 0),
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE reward_items (
  id text PRIMARY KEY CHECK (id ~ '^[a-z0-9-]{2,60}$'),
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 500),
  cost int NOT NULL CHECK (cost BETWEEN 1 AND 100000),
  stock int NOT NULL DEFAULT 0 CHECK (stock >= 0),
  per_account_limit int CHECK (per_account_limit IS NULL OR per_account_limit BETWEEN 1 AND 100),
  active boolean NOT NULL DEFAULT false,
  version int NOT NULL DEFAULT 1,
  created_by text REFERENCES accounts(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE reward_redemptions (
  id uuid PRIMARY KEY,
  account_id text NOT NULL REFERENCES stamp_wallets(account_id),
  item_id text NOT NULL REFERENCES reward_items(id),
  item_name text NOT NULL,
  cost int NOT NULL CHECK (cost > 0),
  idempotency_key text NOT NULL CHECK (length(idempotency_key) BETWEEN 8 AND 80),
  status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','fulfilled','cancelled','rejected')),
  debit_entry_id uuid NOT NULL UNIQUE REFERENCES stamp_ledger(id),
  refund_entry_id uuid UNIQUE REFERENCES stamp_ledger(id),
  decided_by text REFERENCES accounts(id),
  decision_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (account_id, idempotency_key),
  CHECK ((status IN ('cancelled','rejected')) = (refund_entry_id IS NOT NULL))
);
CREATE INDEX reward_redemptions_status ON reward_redemptions(status, created_at);
CREATE INDEX reward_redemptions_account ON reward_redemptions(account_id, created_at DESC);

CREATE TABLE reward_stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id text NOT NULL REFERENCES reward_items(id),
  delta int NOT NULL CHECK (delta <> 0),
  kind text NOT NULL CHECK (kind IN ('adjustment','redemption','release')),
  reason text NOT NULL,
  actor_id text REFERENCES accounts(id),
  redemption_id uuid REFERENCES reward_redemptions(id),
  idempotency_key text UNIQUE CHECK (idempotency_key IS NULL OR length(idempotency_key) BETWEEN 8 AND 80),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind = 'adjustment') = (redemption_id IS NULL))
);
CREATE INDEX reward_stock_item ON reward_stock_movements(item_id, created_at DESC);

CREATE TABLE support_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_kind text NOT NULL CHECK (target_kind IN ('reviewer_case','business_inquiry')),
  target_id uuid NOT NULL,
  author_id text NOT NULL REFERENCES accounts(id),
  message text NOT NULL CHECK (length(message) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX support_notes_target ON support_notes(target_kind, target_id, created_at);

CREATE TABLE disputes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('no_show','shipping','content','conduct','reward','other')),
  summary text NOT NULL CHECK (length(summary) BETWEEN 1 AND 1000),
  application_id uuid REFERENCES applications(id),
  campaign_id uuid REFERENCES campaigns(id),
  reviewer_case_id uuid REFERENCES reviewer_cases(id),
  inquiry_id uuid REFERENCES business_inquiries(id),
  state text NOT NULL DEFAULT 'open' CHECK (state IN ('open','investigating','resolved','dismissed')),
  assignee_id text REFERENCES accounts(id),
  opened_by text NOT NULL REFERENCES accounts(id),
  resolution text,
  resolved_by text REFERENCES accounts(id),
  resolved_at timestamptz,
  idempotency_key text UNIQUE,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((state IN ('resolved','dismissed')) = (resolution IS NOT NULL AND resolved_by IS NOT NULL))
);
CREATE INDEX disputes_state ON disputes(state, created_at);
CREATE TABLE dispute_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dispute_id uuid NOT NULL REFERENCES disputes(id),
  actor_id text NOT NULL REFERENCES accounts(id),
  kind text NOT NULL CHECK (kind IN ('opened','note','state','assign')),
  message text NOT NULL DEFAULT '',
  changes jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX dispute_events_dispute ON dispute_events(dispute_id, created_at);

CREATE TRIGGER stamp_adjustments_append_only BEFORE UPDATE OR DELETE ON stamp_adjustments
  FOR EACH ROW EXECUTE FUNCTION stampy_append_only();
CREATE TRIGGER reward_stock_movements_append_only BEFORE UPDATE OR DELETE ON reward_stock_movements
  FOR EACH ROW EXECUTE FUNCTION stampy_append_only();
CREATE TRIGGER support_notes_append_only BEFORE UPDATE OR DELETE ON support_notes
  FOR EACH ROW EXECUTE FUNCTION stampy_append_only();
CREATE TRIGGER dispute_events_append_only BEFORE UPDATE OR DELETE ON dispute_events
  FOR EACH ROW EXECUTE FUNCTION stampy_append_only();
