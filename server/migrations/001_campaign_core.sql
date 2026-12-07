
CREATE TABLE organizations (id text PRIMARY KEY, name text NOT NULL);
CREATE TABLE accounts (
  id text PRIMARY KEY, auth_subject text UNIQUE, nickname text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE account_roles (
  account_id text NOT NULL REFERENCES accounts(id),
  role text NOT NULL CHECK (role IN ('reviewer','business','admin')),
  PRIMARY KEY (account_id, role)
);
CREATE TABLE memberships (
  account_id text NOT NULL REFERENCES accounts(id), organization_id text NOT NULL REFERENCES organizations(id),
  PRIMARY KEY(account_id, organization_id)
);
CREATE TABLE dev_sessions (
  token_hash text PRIMARY KEY, account_id text NOT NULL REFERENCES accounts(id),
  expires_at timestamptz NOT NULL
);
CREATE TABLE sticker_defs (id text PRIMARY KEY);
CREATE TABLE campaigns (
  id uuid PRIMARY KEY, slug text NOT NULL UNIQUE, organization_id text NOT NULL REFERENCES organizations(id),
  title text NOT NULL, kind text NOT NULL CHECK(kind IN ('visit','delivery','editorial')), category text NOT NULL,
  quota integer NOT NULL CHECK(quota > 0), stamps integer NOT NULL CHECK(stamps >= 0),
  sticker_id text NOT NULL REFERENCES sticker_defs(id), channels text[] NOT NULL CHECK(cardinality(channels) > 0),
  recruit_start timestamptz NOT NULL, recruit_end timestamptz NOT NULL, announce_at timestamptz NOT NULL,
  experience_start timestamptz NOT NULL, experience_end timestamptz NOT NULL, review_due timestamptz NOT NULL,
  CHECK (recruit_start < recruit_end AND recruit_end <= announce_at AND announce_at <= experience_start
    AND experience_start <= experience_end AND experience_end <= review_due),
  state text NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','pending','changes','approved','scheduled','open','closed','selecting','experiencing','reviewing','completed','cancelled','archived')),
  published_at timestamptz, version integer NOT NULL DEFAULT 1,
  details jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE applications (
  id uuid PRIMARY KEY, campaign_id uuid NOT NULL REFERENCES campaigns(id), reviewer_id text NOT NULL REFERENCES accounts(id),
  status text NOT NULL DEFAULT 'applied' CHECK(status IN ('applied','reserve','selected','excluded','cancelled')),
  selected_at timestamptz,
  channel text NOT NULL, channel_url text NOT NULL, message text NOT NULL, plan text NOT NULL, availability text NOT NULL,
  consent_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (campaign_id, reviewer_id)
);
CREATE TABLE operations (
  application_id uuid PRIMARY KEY REFERENCES applications(id), state text NOT NULL, scheduled_at timestamptz,
  schedule_request text, tracking text, shipping jsonb, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE reviews (
  id uuid PRIMARY KEY, application_id uuid NOT NULL UNIQUE REFERENCES applications(id),
  status text NOT NULL CHECK(status IN ('submitted','changes','approved','rejected')), revision integer NOT NULL
);
CREATE TABLE review_submissions (
  review_id uuid REFERENCES reviews(id), revision integer NOT NULL, content jsonb NOT NULL,
  submitted_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (review_id, revision)
);
CREATE TABLE review_decisions (
  id uuid PRIMARY KEY, review_id uuid NOT NULL, revision integer NOT NULL, actor_id text NOT NULL REFERENCES accounts(id),
  decision text NOT NULL, reason text NOT NULL, criteria jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (review_id, revision) REFERENCES review_submissions(review_id, revision),
  UNIQUE (review_id, revision)
);
CREATE TABLE stamp_wallets (account_id text PRIMARY KEY REFERENCES accounts(id));
CREATE TABLE stamp_ledger (
  id uuid PRIMARY KEY, account_id text NOT NULL REFERENCES stamp_wallets(account_id),
  campaign_id uuid REFERENCES campaigns(id), review_id uuid UNIQUE REFERENCES reviews(id),
  amount integer NOT NULL CHECK(amount <> 0), reason text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  CHECK(review_id IS NULL OR amount > 0)
);
CREATE TABLE user_stickers (
  account_id text REFERENCES accounts(id), sticker_id text REFERENCES sticker_defs(id),
  review_id uuid NOT NULL REFERENCES reviews(id), campaign_id uuid NOT NULL REFERENCES campaigns(id),
  awarded_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (account_id, sticker_id)
);
CREATE TABLE notifications (
  id uuid PRIMARY KEY, account_id text NOT NULL REFERENCES accounts(id), kind text NOT NULL,
  subject text NOT NULL, message text NOT NULL, dedupe_key text UNIQUE,
  read_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE audit_events (
  id uuid PRIMARY KEY, actor_id text REFERENCES accounts(id), campaign_id uuid REFERENCES campaigns(id),
  action text NOT NULL, target text NOT NULL, reason text NOT NULL, changes jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX campaign_public ON campaigns (state,recruit_end,id);
CREATE INDEX applications_campaign_status ON applications(campaign_id,status);
CREATE INDEX applications_reviewer ON applications(reviewer_id,created_at);
CREATE INDEX notifications_inbox ON notifications(account_id,created_at);
CREATE INDEX audit_campaign ON audit_events(campaign_id,created_at);
CREATE INDEX stamp_account ON stamp_ledger(account_id,created_at);
