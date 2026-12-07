
CREATE TABLE brands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id text NOT NULL REFERENCES organizations(id),
  profile jsonb NOT NULL,
  version int NOT NULL DEFAULT 1,
  UNIQUE (organization_id,id)
);
CREATE TABLE venues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id text NOT NULL REFERENCES organizations(id),
  brand_id uuid NOT NULL,
  profile jsonb NOT NULL,
  verified boolean NOT NULL DEFAULT false,
  map_approved boolean NOT NULL DEFAULT false CHECK (NOT map_approved OR verified),
  version int NOT NULL DEFAULT 1,
  UNIQUE (organization_id,brand_id,id),
  FOREIGN KEY (organization_id,brand_id) REFERENCES brands(organization_id,id)
);
ALTER TABLE campaigns ADD COLUMN brand_id uuid, ADD COLUMN venue_id uuid;
ALTER TABLE campaigns ADD FOREIGN KEY (organization_id,brand_id) REFERENCES brands(organization_id,id),
  ADD FOREIGN KEY (organization_id,brand_id,venue_id) REFERENCES venues(organization_id,brand_id,id),
  ADD CHECK (venue_id IS NULL OR (brand_id IS NOT NULL AND kind='visit'));

CREATE TABLE service_products (
  id text PRIMARY KEY,
  configuration jsonb NOT NULL,
  active boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0,
  version int NOT NULL DEFAULT 1
);
CREATE TABLE service_product_versions (
  product_id text NOT NULL REFERENCES service_products(id),
  version int NOT NULL,
  snapshot jsonb NOT NULL,
  changed_by text REFERENCES accounts(id),
  changed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (product_id,version)
);
INSERT INTO service_products(id,configuration,sort_order)
SELECT id,jsonb_build_object('name',name,'description',description,'kinds',kinds::jsonb,'channels',channels::jsonb,
  'baseCount',5,'extraCount',45,'days',21,'extraDays',30,'features',jsonb_build_array('신청·선정 관리','콘텐츠·결과 보고서'),
  'basePrice',NULL,'reviewerPrice',NULL,'extraDayPrice',NULL,'channelPrices','{}'::jsonb,
  'supportPrices','{"standard":0,"managed":null}'::jsonb,'productionPrices','{"standard":0,"extended":null}'::jsonb,
  'servicePrices','{"none":0,"brief":null}'::jsonb), ranking
FROM (VALUES
  ('visit','방문형 체험단 모집','매장 방문과 후기 콘텐츠를 운영합니다.','["visit"]','["blog","instagram","youtube","shortform"]',10),
  ('delivery','배송형 체험단 모집','제품 배송과 후기 콘텐츠를 운영합니다.','["delivery"]','["blog","instagram","youtube","shortform"]',20),
  ('blog','블로그 콘텐츠 체험단','검색에서 찾아볼 수 있는 체험 후기를 모집합니다.','["visit","delivery","editorial"]','["blog"]',30),
  ('instagram','인스타그램 콘텐츠 체험단','이미지 중심 콘텐츠를 모집합니다.','["visit","delivery","editorial"]','["instagram"]',40),
  ('shortform','숏폼 콘텐츠 체험단','짧은 영상 콘텐츠를 모집합니다.','["visit","delivery","editorial"]','["shortform"]',50),
  ('multi','복합 채널 캠페인','여러 채널의 콘텐츠를 함께 모집합니다.','["visit","delivery","editorial"]','["blog","instagram","youtube","shortform"]',60),
  ('custom','맞춤형 캠페인','운영 범위와 콘텐츠 요구사항을 상담합니다.','["visit","delivery","editorial"]','["blog","instagram","youtube","shortform"]',70)
) AS p(id,name,description,kinds,channels,ranking);
INSERT INTO service_product_versions(product_id,version,snapshot)
SELECT id,version,to_jsonb(service_products) FROM service_products;

CREATE TABLE business_candidates (
  application_id uuid PRIMARY KEY REFERENCES applications(id),
  bookmarked boolean NOT NULL DEFAULT false,
  submitted_at timestamptz,
  submitted_by text REFERENCES accounts(id)
);
CREATE TABLE business_inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id text REFERENCES organizations(id),
  campaign_id uuid REFERENCES campaigns(id),
  application_id uuid REFERENCES applications(id),
  kind text NOT NULL,
  subject text NOT NULL,
  message text NOT NULL,
  contact jsonb,
  estimate jsonb,
  state text NOT NULL DEFAULT 'received' CHECK (state IN ('received','checking','answered','follow_up','closed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE business_inquiry_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inquiry_id uuid NOT NULL REFERENCES business_inquiries(id),
  author_id text NOT NULL REFERENCES accounts(id),
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX business_inquiry_org ON business_inquiries(organization_id,created_at DESC);
CREATE INDEX campaigns_business_filter ON campaigns(organization_id,brand_id,venue_id,state);
CREATE TABLE business_settings (
  organization_id text PRIMARY KEY REFERENCES organizations(id),
  contact_email text NOT NULL
);
