
CREATE TABLE reviewer_profiles (
  account_id text PRIMARY KEY REFERENCES accounts(id),
  preferences jsonb NOT NULL DEFAULT '{}',
  muted_groups text[] NOT NULL DEFAULT '{}',
  activity_restricted boolean NOT NULL DEFAULT false
);

CREATE TABLE campaign_bookmarks (
  reviewer_id text REFERENCES accounts(id),
  campaign_id uuid REFERENCES campaigns(id),
  saved_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (reviewer_id,campaign_id)
);

CREATE TABLE reviewer_review_drafts (
  application_id uuid PRIMARY KEY REFERENCES applications(id),
  content jsonb NOT NULL,
  saved_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE operations ADD COLUMN preferred_at timestamptz, ADD COLUMN received_at timestamptz,
  ADD COLUMN shipped_at timestamptz, ADD COLUMN completed_at timestamptz;

CREATE TABLE reviewer_levels (
  level int PRIMARY KEY CHECK(level BETWEEN 1 AND 5),
  name text NOT NULL, benefits text NOT NULL DEFAULT '',
  completed int NOT NULL DEFAULT 0, approved int NOT NULL DEFAULT 0,
  on_time int NOT NULL DEFAULT 0, mission int NOT NULL DEFAULT 0,
  max_issues int NOT NULL DEFAULT 10000
);
INSERT INTO reviewer_levels VALUES
  (1,'새싹 탐험가','기본 탐색과 신청',0,0,0,0,10000),
  (2,'초보 탐험가','첫 활동 기록',1,1,0,0,10000),
  (3,'숙련 탐험가','활동 등급 표시',5,5,0,90,3),
  (4,'전문 탐험가','활동 등급 표시',15,15,90,90,2),
  (5,'마스터 탐험가','활동 등급 표시',30,30,95,95,1);

CREATE TABLE reviewer_current_level (
  reviewer_id text PRIMARY KEY REFERENCES accounts(id), level int NOT NULL REFERENCES reviewer_levels(level)
);
CREATE TABLE reviewer_level_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), reviewer_id text NOT NULL REFERENCES accounts(id),
  old_level int NOT NULL, new_level int NOT NULL, changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reviewer_level_history_owner ON reviewer_level_history(reviewer_id,changed_at DESC);

CREATE TABLE reviewer_achievement_definitions (
  id text PRIMARY KEY, name text NOT NULL, description text NOT NULL, image text NOT NULL DEFAULT '',
  metric text NOT NULL, threshold int NOT NULL CHECK(threshold>=1), active boolean NOT NULL DEFAULT true
);
INSERT INTO reviewer_achievement_definitions(id,name,description,metric,threshold) VALUES
  ('first','첫 번째 모험','첫 체험단 활동을 완료했어요.','completed',1),
  ('cafe','카페 탐험가','카페 체험단을 다섯 번 완료했어요.','cafe',5),
  ('discovery','새로운 발견','서로 다른 세 가지 카테고리를 경험했어요.','categories',3),
  ('on-time','시간 약속','기한 안에 제출한 리뷰를 승인받았어요.','onTime',1),
  ('channels','콘텐츠 탐험가','두 가지 채널에서 활동을 완료했어요.','channels',2),
  ('steady','꾸준한 탐험','세 달에 걸쳐 활동을 완료했어요.','months',3),
  ('collector','스티커 수집가','스티커 다섯 장을 모았어요.','stickers',5);
CREATE TABLE reviewer_achievements (
  reviewer_id text REFERENCES accounts(id), achievement_id text REFERENCES reviewer_achievement_definitions(id),
  awarded_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(reviewer_id,achievement_id)
);
CREATE TABLE reviewer_policy (
  id boolean PRIMARY KEY CHECK(id), weights jsonb NOT NULL
);
INSERT INTO reviewer_policy VALUES (true,'{"category":5,"region":4,"kind":2,"channel":3,"history":2,"similar":2,"deadline":1,"distance":3}');

CREATE TABLE reviewer_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reviewer_id text NOT NULL REFERENCES accounts(id), campaign_id uuid REFERENCES campaigns(id),
  application_id uuid REFERENCES applications(id), kind text NOT NULL, subject text NOT NULL, message text NOT NULL,
  state text NOT NULL DEFAULT 'received' CHECK(state IN ('received','checking','more_info','answered','resolved')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reviewer_cases_owner ON reviewer_cases(reviewer_id,created_at DESC);
CREATE TABLE reviewer_case_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), case_id uuid NOT NULL REFERENCES reviewer_cases(id),
  author_id text NOT NULL REFERENCES accounts(id), message text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE reviewer_activity_exceptions (
  application_id uuid PRIMARY KEY REFERENCES applications(id), reason text NOT NULL,
  operator_id text NOT NULL REFERENCES accounts(id), recorded_at timestamptz NOT NULL DEFAULT now()
);
