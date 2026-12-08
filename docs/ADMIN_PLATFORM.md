# 관리자 콘솔 (Admin Control Center)

Phase 06에서 흩어져 있던 운영 화면을 하나의 콘솔로 묶었습니다. 로컬 개발 서버(`npm run dev:phase02`)의 `/admin` 아래에서만 동작하고, 공개 GitHub Pages 데모에는 포함되지 않습니다.

## 구성

| 메뉴 | 경로 | 필요한 권한(하나 이상) | 내용 |
| --- | --- | --- | --- |
| 대시보드 | `/admin` | `dashboard.read` | 기간별(7·30·90일·전체) 실데이터 집계. 권한이 있는 구역만 표시 |
| 작업함 | `/admin/inbox` | `inbox.read` | 처리할 일 모음, 배정·보류·메모, 캠페인 검토·리뷰 검수 바로 처리 ([작업함](ADMIN_WORK_INBOX.md)) |
| 캠페인 운영 | `/admin/campaigns` | `campaign.read` | 기존 캠페인 목록·상세 화면 재사용 |
| 리뷰어 운영 | `/admin/reviewers` | `reviewer.read` | 기존 리뷰어 운영 화면 재사용 |
| 사업자 운영 | `/admin/business` | `business.read`, `support.read` | 기존 사업자 운영 화면 재사용 |
| 스탬프·리워드 | `/admin/rewards` | `stamp.read`, `reward.read` | 교환 처리, 상품·재고, 원장 조회·보정 |
| 고객지원·분쟁 | `/admin/support` | `support.read`, `dispute.read` | 문의 답변·내부 메모, 분쟁 ([고객지원](CUSTOMER_SUPPORT_POLICY.md), [분쟁](DISPUTE_MANAGEMENT.md)) |
| 콘텐츠 | `/admin/content` | `cms.read` | 공지·FAQ·배너·정책 ([CMS](CMS_PLATFORM.md)) |
| 운영 설정 | `/admin/settings` | `settings.read` | 허용된 4개 설정, 버전·사유 기록 |
| 관리자 권한 | `/admin/permissions` | `admin.permission.read` | 역할 부여·회수 ([권한 모델](ADMIN_PERMISSION_MODEL.md)) |
| 감사 로그 | `/admin/audit` | `audit.read` | 필터 조회, CSV 내보내기 ([감사 로그](ADMIN_AUDIT_LOG.md)) |
| 자동화 | `/admin/automation` | `automation.read` | 표시·알림 규칙, 실행 기록 ([자동화](OPERATIONAL_AUTOMATION.md)) |

사이드 메뉴는 권한이 있는 항목만 보여 주지만, 화면은 편의일 뿐입니다. 모든 판단은 서버가 요청마다 다시 합니다.

## 서버 구조

| 파일 | 역할 |
| --- | --- |
| `server/admin-permissions.mjs` | 권한 목록, 요청별 권한 로드, 기존 라우트 권한 매핑 |
| `server/admin-console.mjs` | `/admin/console/*` 라우트 등록 |
| `server/admin-dashboard.mjs` | 대시보드 집계, 확장 구역 등록점 |
| `server/admin-inbox.mjs` | 작업함 원천과 배정 |
| `server/admin-extensions.mjs` | 작업함·대시보드의 리워드·분쟁 확장 |
| `server/rewards.mjs` | 리워드 상품·재고·교환·환급 |
| `server/admin-operations.mjs` | 스탬프 원장·보정, 문의, 분쟁 |
| `server/admin-content.mjs` | CMS, 운영 설정 |
| `server/admin-security.mjs` | 관리자 역할, 감사 로그 |
| `server/automation.mjs` | 운영 자동화 |

화면은 `app/admin/`에 있고 CSS 접두어는 `ac-`입니다(공개 데모 관리자 화면의 `adm-`와 분리).

## 원칙

- 기존 API와 원장을 재사용합니다. 리뷰 승인 시 스탬프 지급은 기존 `moderate()` 경로에서만 일어납니다.
- 원장·감사 로그·재고 이동·내부 메모·분쟁 기록·콘텐츠 버전·설정 버전·자동화 실행 기록은 DB 트리거로 수정·삭제를 막습니다.
- 금액이 걸린 쓰기(교환, 보정, 재고 조정, 분쟁 접수)는 멱등 키로 중복 요청을 한 번만 처리합니다. 여러 사람이 고칠 수 있는 기록은 버전으로 충돌을 막습니다(409 `VERSION_CONFLICT`).
- 매출·ROAS 같은 지표는 만들지 않습니다. 대시보드 숫자는 모두 DB 기록에서 계산합니다.
- 임의 SQL·셸 실행, 원장 직접 수정, 임의 HTML/JS 게시 기능은 없습니다.

## 개발 계정

`/campaign-ops`에서 역할별 개발 관리자 계정을 고를 수 있습니다. `operator`는 최고 관리자, `ops-manager`·`campaign-admin`·`review-admin`·`reward-admin`·`support-admin`·`content-admin`·`analyst`는 각 역할 하나를 가집니다. 개발 서버는 `development`/`test` 모드 밖에서 시작하지 않습니다.
