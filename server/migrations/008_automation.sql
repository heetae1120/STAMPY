-- Phase 06-F: operational automation. Rules may only flag inbox work, raise its priority and send
-- deduplicated reminders. They never approve, reject, sanction, settle, forfeit or adjust anything.
CREATE TABLE automation_rules (
  id text PRIMARY KEY CHECK (id ~ '^[a-z0-9-]{3,60}$'),
  name text NOT NULL,
  description text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  version int NOT NULL DEFAULT 1,
  updated_by text REFERENCES accounts(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO automation_rules(id,name,description) VALUES
  ('review-overdue-reminder','리뷰 마감 경과 알림','마감이 지난 미제출 리뷰어에게 한 번 알리고 작업함에 표시해요.'),
  ('stale-support-flag','답변 목표 시간 경과 표시','답변 목표 시간을 넘긴 문의를 작업함에서 우선으로 올려요.'),
  ('schedule-request-flag','일정 변경 요청 지연 표시','작업함 대기 기준 시간을 넘긴 방문 일정 변경 요청을 우선으로 올려요.'),
  ('dispute-idle-flag','분쟁 조사 지연 표시','작업함 대기 기준 시간 동안 기록이 없는 분쟁을 우선으로 올려요.');

CREATE TABLE automation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trigger text NOT NULL CHECK (trigger IN ('schedule','manual')),
  actor_id text REFERENCES accounts(id),
  results jsonb NOT NULL,
  started_at timestamptz NOT NULL,
  finished_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX automation_runs_recent ON automation_runs(finished_at DESC);
CREATE TRIGGER automation_runs_append_only BEFORE UPDATE OR DELETE ON automation_runs
  FOR EACH ROW EXECUTE FUNCTION stampy_append_only();
