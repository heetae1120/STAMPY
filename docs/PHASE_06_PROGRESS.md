# Phase 06 진행 기록 · Admin Control Center

작업 브랜치: `claude/modest-franklin-4zthd1` (이 세션의 Git 규칙상 지정 브랜치에서만 커밋·푸시합니다. 요청서의 `feature/phase-06-admin-control-center` 대신 사용). main 병합과 배포는 하지 않았습니다.

## 현재 단계

06-B 완료 · 다음 06-C(스탬프·리워드·고객지원·분쟁)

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

## 남은 작업

06-C ~ 06-F (위 계획)

## 설계 결정

- 권한은 세션 캐시 없이 요청마다 DB에서 읽습니다. 회수 즉시 반영됩니다.
- 기존 `admin(actor)` 검사는 그대로 두고 HTTP 계층에서 세분 권한을 추가로 검사합니다. 기존 함수를 고치지 않아 회귀 위험이 작습니다.
- 개발 관리자 계정의 기본 역할은 계정을 처음 만들 때만 부여합니다. 최고 관리자가 회수한 역할이 서버 재시작으로 되살아나지 않습니다.
- 작업함은 기록 상태에서 계산하고, 별도 테이블에는 배정·메모만 겹쳐 저장합니다. 처리 완료 여부를 두 곳에서 관리하지 않아 상태가 어긋나지 않습니다. 승인·반려 같은 결정은 기존 화면과 API에서만 합니다.
- 공개 데모 관리자 화면과 클래스 이름이 겹치지 않도록 콘솔 CSS 접두어는 `ac-`를 씁니다.

## 테스트 결과

| 명령 | 결과 |
| --- | --- |
| `npm run test:phase06` | 3/3 통과 (06-A, 06-B 작업함, 06-B 결정) |
| `npm run test:phase02`, `test:phase03`, `test:phase04` | 통과 |
| `npm run test:business-browser`, `test:reviewer-browser` | 통과 (`STAMPY_CHROME`=no-sandbox Chromium 래퍼) |
| `npm run typecheck` | 통과 |

`tests/reviewer-migration.test.mjs`는 적용된 마이그레이션 수를 3으로 고정해 두었기 때문에 마이그레이션 폴더의 파일 수와 비교하도록 바꾸고, 업그레이드 후 최고 관리자 부트스트랩 확인을 추가했습니다.

## 차단 요소

없음

## 다음 작업

06-C 스탬프·리워드·고객지원·분쟁
