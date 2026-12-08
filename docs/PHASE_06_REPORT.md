# Phase 06 구현 보고 · Admin Control Center

작업 브랜치 `claude/modest-franklin-4zthd1` (기준 main `7ce5a9b`). main 병합과 배포는 하지 않았습니다. 진행 기록은 [PHASE_06_PROGRESS.md](PHASE_06_PROGRESS.md)에 있습니다.

## A. 인수인계 분석

- Phase 05 보고서와 리워드 서버 코드가 없어 **Phase 05 미완료**로 판단했습니다. 06-C에서 기존 `stamp_ledger` 위에 리워드 상품·재고·교환·환급 핵심을 최소로 구현했습니다(가짜 응답·잔액 직접 수정 없음).
- 운영자 권한은 `role==='admin'` 단일 검사였고, 감사 로그와 원장에 수정·삭제 방지 장치가 없었습니다.

## B. 기능별 상태

| 영역 | 상태 | 비고 |
| --- | --- | --- |
| 06-A 통합 레이아웃·대시보드 | 완료 | 권한별 메뉴, DB 집계, 기간 선택. 매출·ROAS 없음 |
| 06-A 역할·세분 권한 | 완료 | 8개 역할, 37개 권한, 기존 라우트 포함 서버 검사, 미매핑 거부 |
| 06-B 작업함 | 완료 | 10개 원천, 배정·보류·메모, 캠페인 검토·리뷰 검수 바로 처리(기존 API) |
| 06-C 스탬프 원장·보정 | 완료 | 출처 구분 조회, 멱등 보정, 잔액 음수 불가 |
| 06-C 리워드 상품·재고·교환 | 완료(서버·관리자) | 리뷰어 화면 연결은 Phase 07 후보 |
| 06-C 고객지원·분쟁 | 완료 | 내부 메모, 분쟁 조사·종결(제재 연동 없음) |
| 06-D CMS·운영 설정 | 완료 | 일반 글 블록만, 게시 스냅샷, 허용된 설정 4개 |
| 06-E 권한 관리·감사 로그 | 완료 | 자기 상승·마지막 최고 관리자 제거 차단, 필터·커서, 안전한 CSV |
| 06-F 운영 자동화 | 완료 | 표시·중복 없는 알림만, 10분 주기, 수동 실행, 실행 기록 |
| 06-F 통합·회귀 테스트 | 완료 | 전체 콘솔 라우트 권한 검사, 콘솔 Chrome 테스트 |

## C. 소스 변경

기준 대비 40개 파일(추가 32, 수정 8). 수정한 기존 파일은 `server/http.mjs`(권한 가드·콘솔 라우트·CSS 주입), `server/db.mjs`(개발 관리자 계정·최고 관리자 부트스트랩), `server/start.mjs`(개발 리워드 시드·자동화 주기), `server/fixtures.mjs`, `app/phase02/Operations.tsx`(콘솔 연결), `app/phase02/Manage.tsx`(뒤로 가기 경로), `package.json`(테스트 스크립트), `tests/reviewer-migration.test.mjs`입니다. 기존 기능은 삭제하지 않았습니다.

새 서버 모듈: `admin-permissions`, `admin-console`, `admin-dashboard`, `admin-inbox`, `admin-extensions`, `rewards`, `admin-operations`, `admin-content`, `admin-security`, `automation`. 새 화면: `app/admin/` 아래 콘솔, 대시보드, 작업함, 리워드, 고객지원, 콘텐츠, 설정, 권한·감사, 자동화, 게시 배너.

## D. DB와 API

마이그레이션 `004`~`008`을 추가했습니다(기존 `001`~`003`은 그대로). 테이블은 [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md), 경로와 권한은 [API_SPEC.md](API_SPEC.md)에 정리했습니다.

## E. 테스트 결과 (마지막 실행, 이 브랜치)

| 명령 | 결과 |
| --- | --- |
| `npm run typecheck` | 통과 |
| `npm test` | 9/9 |
| `npm run test:phase02` | 1/1 |
| `npm run test:phase03` | 1/1 |
| `npm run test:phase04` | 2/2 (리뷰어 마이그레이션 포함) |
| `npm run test:phase06` | 8/8 (06-A~06-F, 콘솔 라우트 권한 통합) |
| `npm run test:business-browser` | 1/1 |
| `npm run test:reviewer-browser` | 1/1 |
| `npm run test:admin-browser` | 1/1 (신규) |

브라우저 테스트는 `npm run build:phase02` 후 `STAMPY_CHROME`(샌드박스 없는 Chromium 래퍼)로 실행했습니다. 통합 테스트가 잘못된 형식의 교환 ID에서 500을 내는 문제를 찾아 422로 고쳤습니다(관리자 처리, 리뷰어 취소).

`tests/reviewer-migration.test.mjs`는 적용 마이그레이션 수를 3으로 고정해 두었기에 폴더의 파일 수와 비교하도록 바꿨습니다. 단언을 완화한 것이 아니라 새 마이그레이션을 반영한 것입니다.

## F. 관리자 사용법

1. `npm run dev:phase02` 실행 후 `/campaign-ops`에서 관리자 계정 선택(`operator`는 최고 관리자, 나머지는 역할별 계정)
2. `/admin`에서 대시보드 확인, 작업함에서 담당자 지정·처리
3. 리워드 교환은 스탬프·리워드 메뉴에서 지급 완료·반려, 재고는 사유와 함께 조정
4. 문의는 고객지원 메뉴에서 답변·내부 메모, 다툼은 분쟁으로 접수
5. 공지·FAQ·배너·정책은 콘텐츠 메뉴에서 작성 후 게시
6. 역할 변경은 관리자 권한 메뉴, 기록 확인은 감사 로그, 자동화 규칙은 자동화 메뉴

## G. Git과 배포

커밋(브랜치 `claude/modest-franklin-4zthd1`, 원격에 푸시):

- `c7467c9` feat(admin): unified admin layout and dashboard
- `514cdc0` feat(admin): operational work inbox
- `b62c983` feat(admin): campaign and reviewer operations
- `a2e3a54` feat(admin): rewards and support integration
- `fe13942` feat(cms): content management system
- `15248c7` feat(admin): granular permissions and audit logs
- `35f9859` feat(admin): operational automation
- `3d4d1c3` test(admin): integration and regression tests
- docs(admin): phase 06 implementation report (이 문서)

요청서의 `feature/phase-06-admin-control-center` 대신 세션 규칙상 지정 브랜치를 썼습니다. main 병합, 강제 푸시, 배포, 운영 데이터 접근은 하지 않았습니다. 공개 GitHub Pages 빌드에는 콘솔이 포함되지 않습니다.

## H. 위험과 한계

- 인증은 여전히 개발 세션입니다. 실제 로그인·관리자 MFA 없이는 운영에 쓸 수 없습니다.
- 자동화 주기는 개발 서버 프로세스 안의 타이머입니다. 운영에서는 별도 작업자와 잠금이 필요합니다.
- 리뷰어 화면의 리워드샵·교환 내역은 아직 공개 데모(localStorage) 경로를 씁니다. 서버 API는 준비되어 있습니다.
- 개발 서버는 예시 리워드 1개(`dev-sample-voucher`)를 시드합니다. 개발 DB에만 들어가며 운영 시드가 아닙니다.
- `ANALYST`에는 자동화 보기 권한이 없습니다. 필요하면 새 마이그레이션으로 역할을 조정해야 합니다(004는 고치지 않음).
- 감사 로그 조회는 서버 페이지 단위이고 보존 기간 정책은 아직 정하지 않았습니다.

## I. Phase 07 인수인계

- 리뷰어 리워드샵·교환 내역 화면을 `/reviewer/rewards`, `/reviewer/redemptions` API로 연결
- 실제 인증 연결 후 관리자 MFA, 세션 만료, 권한 변경 알림
- 운영 DB·작업자 분리(자동화·알림 큐), 감사 로그 보존 정책
- 배송이 필요한 리워드의 주소 처리와 접근 통제(개인정보 정책 확정 후)
- 이번 단계의 금지 범위(실제 이메일·SMS·카카오, 택배 API, PG, 회원가입·로그인)는 그대로 Phase 07 이후 결정 사항입니다.
