-- Phase 06-B: triage overlay for the operational work inbox.
-- Work items themselves are derived from live campaign, review, venue and support records; this table only
-- stores who is handling an item, its triage status and internal notes. Finishing the underlying record
-- removes the item from the inbox.
CREATE TABLE admin_work_items (
  kind text NOT NULL CHECK (kind ~ '^[a-z_]{3,40}$'),
  target text NOT NULL CHECK (length(target) BETWEEN 1 AND 80),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','snoozed')),
  assignee_id text REFERENCES accounts(id),
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal','high')),
  snoozed_until timestamptz,
  note text NOT NULL DEFAULT '' CHECK (length(note) <= 1000),
  flag text,
  flagged_at timestamptz,
  version int NOT NULL DEFAULT 1,
  updated_by text REFERENCES accounts(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (kind, target),
  CHECK (status <> 'snoozed' OR snoozed_until IS NOT NULL)
);
CREATE INDEX admin_work_items_assignee ON admin_work_items(assignee_id, status);
