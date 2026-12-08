# Phase 06 진행 기록 · Admin Control Center

작업 브랜치: `claude/modest-franklin-4zthd1` (이 세션의 Git 규칙상 지정 브랜치에서만 커밋·푸시합니다. 요청서의 `feature/phase-06-admin-control-center` 대신 사용). main 병합과 배포는 하지 않았습니다.

## 현재 단계

Phase 06 완료 (06-A~06-F, 통합·회귀 테스트, 문서). main 병합·배포는 사용자 승인 대기

## 인수인계 분석 (작업 시작 시점, main `7ce5a9b`)

| 항목 | 확인 결과 |
| --- | --- |
| 브랜치 | 원격: `main`, `feature/phase-04-reviewer-experience`(병합됨), 작업 브랜치. Phase 05 브랜치 없음 |
| Phase 05 | `docs/PHASE_05_REPORT.md` 없음. 서버에 리워드 상품·재고·교환·환급 코드와 테이블이 없음. `/my/redemptions`와 리워드샵은 공개 데모(localStorage) 경로. **Phase 05 미완료로 판단** |
| 스택 | React 19 + TypeScript + esbuild SPA, Node HTTP 서버(`server/`), PGlite(파일형 PostgreSQL), 마이그레이션 001~003 |
| 인증·역할 | 개발 세션 쿠키(`dev_sessions`), `account_roles`의 reviewer/business/admin 3종. 운영자 권한은 `role==='admin'` 단일 검사 |
| 기존 관리자 화면 | `/admin`(로컬 모드): 운영 현황, 캠페인 목록·상세, 사업자 운영(`AdminBusiness`), 리뷰어 운영(`AdminReviewer`). 공개 데모 `/admin`은 `app/pages/admin/Admin.tsx` |
| 원장 | `stamp_ledger`(리뷰당 1회 UNIQUE), `user_stickers`, 리뷰 승인 시 `moderate()`가 지급 |
| 감사 | `audit_events`에 상태 변경 기록. 수정·삭제 방지 장치는 없었음 |
| 테스트 | `npm test`, `test:phase02/03/04`, 브라우저 2종(`STAMPY_CHROME` 필요) |

Phase 05 의존성 처리 원칙: 06-C에서 리워드 상품·재고·교환·취소 환급을 **기존 `stamp_ledger`에 실제 차감·환급 행을 쓰는 방식**으로 최소 구현합니다. 가짜 응답이나 잔액 직접 수정은 쓰지 않습니다.

## 계획

| 단계 | 내용 | 마이그레이션 |
| --- | --- | --- |
| 06-A | 관리자 역할 8종·세분 권한, 서버 권한 가드(기존 라우트 포함, 미매핑 거부), 감사·원장 수정 불가 트리거, 통합 레이아웃과 DB 기반 대시보드 | 004 |
| 06-B | 운영 작업함: 실데이터에서 처리할 일을 모으고 배정·상태·메모를 겹쳐 저장 | 005 |
| 06-C | 스탬프 원장 조회·멱등 보정, 리워드 상품·재고·교환·취소 환급, 문의 내부 메모, 분쟁 | 006 |
| 06-D | CMS(공지·FAQ·배너·정책, 버전·게시), 운영 설정(허용 키·버전) | 007 |
| 06-E | 관리자 권한 부여·회수(자기 권한 상승·마지막 최고 관리자 제거 방지), 감사 로그 조회·안전한 CSV | - |
| 06-F | 표시·알림만 하는 자동화 규칙, 통합·회귀 테스트, 문서 | 008 |

## 완료

### 06-A
- `server/migrations/004_admin_permissions.sql`: `admin_roles`(8종), `admin_role_assignments`, `audit_events`·`stamp_ledger` UPDATE/DELETE/TRUNCATE 차단 트리거, 감사 조회 인덱스
- `server/admin-permissions.mjs`: 권한 목록, `loadAdminAccess`, `requirePermission`, 기존 라우트 권한 매핑
- `server/http.mjs`: 관리자 요청마다 DB에서 권한을 읽고 `/admin`·`/manage`·`/business` 경로를 권한으로 검사(매핑 없으면 403)
- `server/db.mjs`: 역할별 개발 관리자 계정 7개(`/dev/admin-identities`), 최고 관리자가 없는 DB에서만 `operator`에 SUPER_ADMIN 부여
- `server/admin-dashboard.mjs`, `server/admin-console.mjs`: `/admin/console/session`, `/admin/console/dashboard?period=7d|30d|90d|all`
- `app/admin/`: 통합 레이아웃(권한별 사이드 메뉴), 대시보드. 기존 캠페인·리뷰어·사업자 화면은 콘솔 메뉴 안에서 그대로 재사용

### 06-B
- `server/migrations/005_admin_work_inbox.sql`: `admin_work_items`(담당자·상태·우선순위·보류·내부 메모·자동 표시, 낙관적 버전)
- `server/admin-inbox.mjs`: 캠페인 검토, 리뷰 검수, 일정 변경 요청, 체험 분쟁 상태, 리뷰 마감 경과, 매장 검증, 리뷰어·사업자 문의를 실데이터에서 모음. 항목마다 필요한 권한으로 보기·배정을 제한. 배정 대상도 같은 권한을 가진 관리자만 허용. 현재 존재하는 작업에만 메모 가능. 변경은 감사 로그(`inbox.update`)
- API: `GET /admin/console/inbox?view=active|mine|unassigned|snoozed|all&kind=`, `GET /admin/console/inbox/assignees?kind=`, `PATCH /admin/console/inbox/:kind/:target`
- 작업함에서 캠페인 검토(승인·보완 요청)와 리뷰 검수(승인·보완·반려)를 바로 처리. 기존 `/manage/campaigns/:id/state`, `/admin/reviews/:id/decision` API를 그대로 호출해 스탬프·스티커 지급은 기존 경로에서 리뷰당 한 번만 일어남. 평점·긍정 표현은 검수 기준이 아니라고 화면에 표시
- `app/admin/Inbox.tsx`, `app/admin/ui.tsx`(보조 버튼 기본 폼, 열 때만 불러오는 상세)

### 06-C
- `server/migrations/006_rewards_support.sql`: `stamp_adjustments`(멱등 키), `reward_items`, `reward_redemptions`, `reward_stock_movements`, `support_notes`, `disputes`, `dispute_events`. 보정·재고 이동·내부 메모·분쟁 기록은 수정·삭제 불가 트리거
- `server/rewards.mjs` (Phase 05 핵심 의존성): 리뷰어 교환은 지갑 잠금 → 멱등 키 재전송 확인 → 상품 잠금 → 한도·재고·잔액 확인 → 원장 차감 행 + 재고 이동 행을 한 트랜잭션에 기록. 취소·반려는 환급 원장 행 한 번과 재고 복원. 지급 완료는 되돌릴 수 없음. 가격 변경은 기존 교환에 영향 없음(신청 시 가격 저장)
- `server/admin-operations.mjs`: 스탬프 원장 조회(출처 구분), 멱등 보정(±1000, 잔액 음수 불가, 리뷰어 알림), 문의 통합 목록·상세·내부 메모, 분쟁 접수·조사·종결. 분쟁 종결은 `dispute.resolve` 권한과 10자 이상 결과 기록이 필요하고, 제재·스탬프 회수·리뷰 결정은 하지 않음
- `server/admin-extensions.mjs`: 작업함에 리워드 교환·분쟁, 대시보드에 리워드·분쟁 집계 추가
- 리뷰어 API: `GET /reviewer/rewards`, `POST /reviewer/rewards/:id/redeem`, `GET /reviewer/redemptions`, `POST /reviewer/redemptions/:id/cancel`
- 화면: `app/admin/Rewards.tsx`(교환 처리, 상품·재고, 원장·보정), `app/admin/Support.tsx`(문의 답변·내부 메모, 분쟁)
- 개발용 예시 리워드 1개(`dev-sample-voucher`)를 `seedDevelopmentRewards`로 개발 서버에만 추가. 재고도 이동 기록으로 입고

### 06-D
- `server/migrations/007_cms_settings.sql`: `cms_entries`(초안·게시 스냅샷·보관), `cms_entry_versions`, `platform_settings`, `platform_setting_versions`(수정·삭제 불가)
- `server/admin-content.mjs`: 본문은 문단·소제목·목록 블록의 일반 글만 허용(HTML 태그·`javascript:` 거부). 링크는 HTTPS나 사이트 안 경로만. 게시하면 그 시점 스냅샷이 고정되고, 이후 수정은 다시 게시할 때만 노출. 작성(`cms.edit`)과 게시(`cms.publish`) 권한 분리
- 운영 설정은 허용된 4개 키만 타입·범위 검사 후 변경(`settings.manage`, 사유와 현재 버전 필요). 작업함 오래 대기 기준, 문의 답변 목표 시간, 리뷰어 교환 허용, 재고 부족 기준이 실제 동작에 반영됨
- 공개 API `GET /content?kind=&audience=`(게시 스냅샷만). 로컬 체험단 목록에 게시된 배너를 일반 글로 표시
- 화면: `app/admin/Content.tsx`, `app/admin/Settings.tsx`, `app/admin/Published.tsx`

### 06-E
- `server/admin-security.mjs`: 관리자 계정·역할 조회, 역할 부여·회수. 자기 계정 변경 금지(`SELF_CHANGE`), 내가 가지지 않은 권한이 든 역할 부여 금지(`ESCALATION`), 마지막 SUPER_ADMIN 회수 금지(모든 SUPER_ADMIN 배정을 잠근 뒤 확인, `LAST_SUPER_ADMIN`). 변경은 즉시 반영(요청마다 권한 조회)
- 감사 로그 조회: 처리자·작업 앞부분·대상·기간 필터, 100건 단위 커서 페이지. CSV 내보내기는 `audit.export` 권한, 시작일 필수, 5,000건 제한, `= + - @`·제어문자로 시작하는 칸 앞에 `'`를 붙여 수식 실행 방지, 내보내기 자체도 감사 로그에 기록
- 개발 서버는 `development`/`test` 모드 밖에서 시작을 거부하고(`createAppServer`, `start.mjs`), 개발 계정 세션 API도 이 서버에만 있음
- 화면: `app/admin/Security.tsx`(관리자 권한, 감사 로그)

### 06-F 자동화
- `server/migrations/008_automation.sql`: `automation_rules`(4개 규칙, 켜기·끄기, 버전), `automation_runs`(실행 기록, 수정·삭제 불가)
- `server/automation.mjs`: 작업함과 같은 원천을 읽고, 할 수 있는 일은 두 가지뿐입니다. 작업함 항목에 자동 표시를 한 번 붙이며 우선순위를 올리기, 리뷰 마감이 지난 리뷰어에게 중복 없는 알림 한 번 보내기. 같은 표시는 다시 쓰지 않으므로 담당자가 낮춘 우선순위를 다시 올리지 않습니다. 캠페인·신청·리뷰·리워드·분쟁·제재·원장 기록은 바꾸지 않습니다
- 규칙: 리뷰 마감 경과 알림, 답변 목표 시간 경과 표시, 일정 변경 요청 지연 표시, 분쟁 조사 지연 표시
- API: `GET /admin/console/automation`(`automation.read`), `POST /admin/console/automation/run`(`automation.run`), `PATCH /admin/console/automation/:id`(`automation.manage`, 사유·버전 필요)
- 개발 서버(`start.mjs`)가 10분마다 정기 실행. 무언가 표시하거나 알렸을 때만 감사 로그(`automation.run`)를 남기고, 실행 기록은 매번 남김
- 대시보드 `automation` 구역(자동 표시된 미처리 작업, 최근 실행 확인 건수), 화면 `app/admin/Automation.tsx`

### 통합·회귀 테스트
- `tests/phase06.test.mjs` 통합 테스트: 콘솔 라우트 36개 전부에 대해 비로그인 401, 리뷰어·사업자 403, 권한 없는 관리자 403 `PERMISSION_DENIED`, 권한 있는 관리자 비거부·500 없음
- `tests/admin-browser.test.mjs`(`npm run test:admin-browser`): 최고 관리자로 12개 메뉴를 1440px·390px에서 열어 오류·가로 넘침 없음 확인, 콘텐츠 담당 메뉴 제한, 리뷰어 차단
- 통합 테스트로 찾은 문제: 잘못된 형식의 교환 ID가 500을 냄 → 422로 수정(관리자 처리, 리뷰어 취소)

### 문서
- 추가: `ADMIN_PLATFORM`, `ADMIN_WORK_INBOX`, `ADMIN_PERMISSION_MODEL`, `ADMIN_AUDIT_LOG`, `CMS_PLATFORM`, `CUSTOMER_SUPPORT_POLICY`, `DISPUTE_MANAGEMENT`, `OPERATIONAL_AUTOMATION`, `PHASE_06_REPORT`
- 갱신: `README.md`, `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `API_SPEC.md`, `DEVELOPMENT_ROADMAP.md`, `CLAUDE.md`

## 남은 작업

없음(Phase 06 범위). Phase 07 후보는 보고서 I절. 리뷰어 화면의 리워드샵·교환 내역은 아직 공개 데모 경로를 씁니다(API는 준비됨, 화면 연결은 Phase 07 후보).

## 설계 결정

- 권한은 세션 캐시 없이 요청마다 DB에서 읽습니다. 회수 즉시 반영됩니다.
- 기존 `admin(actor)` 검사는 그대로 두고 HTTP 계층에서 세분 권한을 추가로 검사합니다. 기존 함수를 고치지 않아 회귀 위험이 작습니다.
- 개발 관리자 계정의 기본 역할은 계정을 처음 만들 때만 부여합니다. 최고 관리자가 회수한 역할이 서버 재시작으로 되살아나지 않습니다.
- 작업함은 기록 상태에서 계산하고, 별도 테이블에는 배정·메모만 겹쳐 저장합니다. 처리 완료 여부를 두 곳에서 관리하지 않아 상태가 어긋나지 않습니다. 승인·반려 같은 결정은 기존 화면과 API에서만 합니다.
- 자동화는 결정하지 않습니다. 표시와 알림만 하고, 승인·반려·제재·분쟁 종결·스탬프 회수·재고 조정·캠페인 종료는 사람만 기존 API로 합니다. 시스템 실행에는 처리자가 없으므로 감사 로그의 처리자는 비어 있습니다.
- 공개 데모 관리자 화면과 클래스 이름이 겹치지 않도록 콘솔 CSS 접두어는 `ac-`를 씁니다.

## 테스트 결과

| 명령 | 결과 |
| --- | --- |
| `npm run test:phase06` | 8/8 통과 (06-A, 06-B 작업함, 06-B 결정, 06-C, 06-D, 06-E, 06-F, 콘솔 라우트 권한 통합) |
| `npm run test:phase02`, `test:phase03`, `test:phase04` | 통과 |
| `npm test` | 9/9 통과 |
| `npm run test:business-browser`, `test:reviewer-browser`, `test:admin-browser` | 통과 (`STAMPY_CHROME`=no-sandbox Chromium 래퍼) |
| `npm run typecheck` | 통과 |

`tests/reviewer-migration.test.mjs`는 적용된 마이그레이션 수를 3으로 고정해 두었기 때문에 마이그레이션 폴더의 파일 수와 비교하도록 바꾸고, 업그레이드 후 최고 관리자 부트스트랩 확인을 추가했습니다.

## 차단 요소

없음

## 다음 작업

사용자 검토 후 main 병합 여부 결정. Phase 07은 시작하지 않음
