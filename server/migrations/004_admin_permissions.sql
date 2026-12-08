-- Phase 06-A/E: granular admin roles and append-only audit/ledger records.
CREATE TABLE admin_roles (
  id text PRIMARY KEY CHECK (id ~ '^[A-Z_]{3,40}$'),
  name text NOT NULL,
  description text NOT NULL,
  permissions text[] NOT NULL,
  sort_order int NOT NULL
);
INSERT INTO admin_roles(id,name,description,permissions,sort_order) VALUES
 ('SUPER_ADMIN','최고 관리자','모든 운영 기능과 관리자 권한 관리',ARRAY[
   'dashboard.read','inbox.read','inbox.assign','campaign.read','campaign.manage','campaign.operate',
   'review.moderate','reviewer.read','reviewer.restrict','reviewer.policy','business.read','business.verify','business.product',
   'stamp.read','stamp.adjust','reward.read','reward.manage','reward.inventory','reward.fulfill',
   'support.read','support.reply','dispute.read','dispute.manage','dispute.resolve',
   'cms.read','cms.edit','cms.publish','settings.read','settings.manage','announcement.send',
   'audit.read','audit.export','admin.permission.read','admin.permission.manage',
   'automation.read','automation.manage','automation.run'],10),
 ('OPERATIONS_MANAGER','운영 총괄','캠페인·리뷰·사업자·분쟁 운영 전반',ARRAY[
   'dashboard.read','inbox.read','inbox.assign','campaign.read','campaign.manage','campaign.operate',
   'review.moderate','reviewer.read','reviewer.restrict','business.read','business.verify',
   'stamp.read','reward.read','support.read','support.reply','dispute.read','dispute.manage','dispute.resolve',
   'cms.read','settings.read','announcement.send','audit.read','admin.permission.read','automation.read','automation.run'],20),
 ('CAMPAIGN_MANAGER','캠페인 담당','캠페인 검토·공개와 선정·체험 진행',ARRAY[
   'dashboard.read','inbox.read','campaign.read','campaign.manage','campaign.operate','reviewer.read','business.read','business.verify'],30),
 ('REVIEW_MANAGER','리뷰 검수 담당','제출된 리뷰 검수와 리뷰어 활동 확인',ARRAY[
   'dashboard.read','inbox.read','campaign.read','review.moderate','reviewer.read','dispute.read'],40),
 ('REWARD_MANAGER','리워드 담당','스탬프 원장·리워드 재고·교환 처리',ARRAY[
   'dashboard.read','inbox.read','reviewer.read','stamp.read','stamp.adjust',
   'reward.read','reward.manage','reward.inventory','reward.fulfill'],50),
 ('SUPPORT_MANAGER','고객지원 담당','리뷰어·사업자 문의와 분쟁 접수·조사',ARRAY[
   'dashboard.read','inbox.read','campaign.read','reviewer.read','business.read',
   'support.read','support.reply','dispute.read','dispute.manage'],60),
 ('CONTENT_MANAGER','콘텐츠 담당','공지·FAQ·배너·정책 콘텐츠 작성과 게시',ARRAY[
   'dashboard.read','cms.read','cms.edit','cms.publish','announcement.send'],70),
 ('ANALYST','분석 담당','운영 현황 읽기 전용',ARRAY[
   'dashboard.read','campaign.read','reviewer.read','business.read','stamp.read','reward.read','audit.read'],80);

CREATE TABLE admin_role_assignments (
  account_id text NOT NULL REFERENCES accounts(id),
  role_id text NOT NULL REFERENCES admin_roles(id),
  granted_by text REFERENCES accounts(id),
  granted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, role_id)
);
CREATE INDEX admin_role_assignments_role ON admin_role_assignments(role_id);

-- Records that must never be edited or removed once written.
CREATE FUNCTION stampy_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'append-only table: %', TG_TABLE_NAME USING ERRCODE = 'P0001';
END
$$;
CREATE TRIGGER audit_events_append_only BEFORE UPDATE OR DELETE ON audit_events
  FOR EACH ROW EXECUTE FUNCTION stampy_append_only();
CREATE TRIGGER audit_events_no_truncate BEFORE TRUNCATE ON audit_events
  FOR EACH STATEMENT EXECUTE FUNCTION stampy_append_only();
CREATE TRIGGER stamp_ledger_append_only BEFORE UPDATE OR DELETE ON stamp_ledger
  FOR EACH ROW EXECUTE FUNCTION stampy_append_only();
CREATE TRIGGER stamp_ledger_no_truncate BEFORE TRUNCATE ON stamp_ledger
  FOR EACH STATEMENT EXECUTE FUNCTION stampy_append_only();
CREATE INDEX audit_events_created ON audit_events(created_at DESC, id);
CREATE INDEX audit_events_actor ON audit_events(actor_id, created_at DESC);
CREATE INDEX audit_events_action ON audit_events(action, created_at DESC);
