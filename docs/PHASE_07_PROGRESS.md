# Phase 07 진행 기록 — 분석·리포트

작업 브랜치: `claude/modest-franklin-4zthd1` (세션 규칙상 지정된 브랜치. 제안된 `feature/phase-07-analytics-reporting`은 쓰지 않음)

## 현재 단계

Phase 07 완료 (07-A~07-G). 최종 보고: [PHASE_07_REPORT.md](PHASE_07_REPORT.md)

| 단계 | 상태 |
| --- | --- |
| 07-A Phase 05 미완성 점검·리워드 서버 연동·정합성 | 구현 및 검증 완료 |
| 07-B 공통 KPI 엔진·기간·비교 | 구현 및 검증 완료 |
| 07-C 사업자 캠페인 분석 | 구현 및 검증 완료 |
| 07-D 리뷰어 개인 분석 | 구현 및 검증 완료 |
| 07-E 관리자 분석 센터·비용 | 구현 및 검증 완료 |
| 07-F PDF/CSV 리포트·재진행 추천 | 구현 및 검증 완료 |
| 07-G 접근·성능·통합 테스트, 문서 | 구현 및 검증 완료 |

## 07-A Phase 05 점검 결과

Phase 05(리워드샵) 보고서·`AGENTS.md`는 저장소에 없다. 리워드 핵심(상품·재고·교환·환급 원장)은 Phase 06-C에서 서버에 만들어졌지만, 리뷰어 화면(`/rewards`, `/my/redemptions`)은 로컬 모드에서도 공개 데모 저장소(localStorage)를 쓰고 있었다.

### 이번에 고친 것

- 로컬(개발 서버) 모드에서 `/rewards`, `/rewards/:id`, `/my/redemptions`를 서버 화면(`app/reviewer/Rewards.tsx`)으로 연결. 잔액·상품·교환 내역은 `/reviewer/rewards`, `/reviewer/redemptions` API만 사용하고, 요청이 실패하면 오류를 보여 줄 뿐 데모 데이터로 바꾸지 않는다.
- 교환 요청은 멱등 키(`idempotencyKey`)와 `expectedCost`를 보내 가격 변경·중복 클릭을 막는다.
- 공개 데모 빌드(GitHub Pages)는 바뀌지 않았다. 데모 활동은 브라우저에만 있고 서버로 가지 않는다.
- 리워드 상품에 내부 단가(`unit_cost`)를 추가하고 교환 시점 값을 `reward_redemptions.unit_cost`에 스냅샷으로 남긴다. 단가 변경은 과거 교환에 소급되지 않는다. 단가는 `cost.read` 권한자만 보고 `cost.manage` 권한자만 등록한다. 리뷰어 응답에는 포함되지 않는다.
- 정합성 점검(`server/analytics/quality.mjs`): 읽기 전용 쿼리로 원장·재고·교환 불일치, 모집 초과, 지급 누락 등을 찾는다. 자동으로 고치거나 지우지 않는다.

### Phase 05 미구현으로 남은 것 (이번 단계에서 만들지 않음)

| 항목 | 상태 |
| --- | --- |
| 리워드 정책 버전 관리 | 없음. 상품 가격은 교환 시점 값(`cost`)이 교환 행에 남는다 |
| 캠페인별 보상 스냅샷 | `campaigns.stamps`가 지급 기준. 별도 정책 테이블 없음 |
| 상품 옵션·옵션별 재고 | 없음 |
| 배송형 리워드·배송지 | 없음. 실제 배송을 켜지 않음 |
| 관심 상품(위시리스트) | 없음 |
| 브랜드 제휴 상품 | 없음 |
| 스탬프 소멸(EXPIRE) | 없음. 원장 분류에서 소멸은 항상 0 |
| 스티커 컬렉션 | 있음 (`user_stickers`) |
| 원가·예산 | 07-E에서 추가 (`migration 009`) |

## 집계 기준

`docs/KPI_DEFINITIONS.md` 참고. 요약: KST·반열림 기간, 월요일 주 시작, 분모 0은 계산 불가(null), 표시할 때만 반올림, 리뷰 1건=제출물 1건(재제출·URL은 별도 집계), 비율은 캠페인 코호트로, 추이는 이벤트 시각으로 집계.

## 07-B 변경 파일

- `server/analytics/period.mjs` (신규): 프리셋, 직접 선택, 이전 기간, 버킷, `compare`
- `server/analytics/kpi.mjs` (신규): `METRICS`, `applicationRows`, `summarize`, `rates`, `campaignBreakdown`(가중·단순), `channelBreakdown`, `funnel`, `trends`
- `docs/KPI_DEFINITIONS.md` (신규)
- `tests/phase07.test.mjs`: 기간 경계, 손으로 계산한 11건 시나리오, 실제 API 시나리오

## 변경 파일 (07-A)

- `app/main.tsx`, `app/phase02/Operations.tsx`: 로컬 모드 라우팅에 `/rewards` 추가
- `app/reviewer/Rewards.tsx` (신규), `app/reviewer/Workspace.tsx`
- `server/rewards.mjs`: 단가 스냅샷·권한별 노출
- `server/admin-permissions.mjs`: `analytics.read`, `analytics.export`, `cost.read`, `cost.manage`, `report.read`
- `server/migrations/009_analytics_reporting.sql` (신규): 권한, 비용·예산, 리포트 스냅샷·렌더·다운로드, 내보내기 이력, 분석용 인덱스
- `server/analytics/quality.mjs` (신규)
- `tests/helpers/server.mjs`, `tests/phase07.test.mjs` (신규), `package.json`(`test:phase07`)

## 07-C 변경 파일

- `server/analytics/business.mjs` (신규): 대시보드·상세·비교·비용·CSV, `server/analytics/exports.mjs` (신규): CSV 셀 보호·내보내기 이력·속도 제한
- `server/http.mjs`: 라우트 등록, 로컬 `analytics.css` 제공
- `app/analytics/charts.tsx`, `app/analytics/analytics.css` (신규): 공용 지표 카드·막대·작은 추이 그래프·표
- `app/business/Analytics.tsx` (신규), `Portal.tsx`(성과 분석 메뉴), `Work.tsx`(보고서 탭에 캠페인 성과)
- 평균 소요 시간에서 순서가 뒤바뀐 기록(음수 간격)을 제외하고, 정합성 점검 `submission_before_experience`를 추가

## 07-D 변경 파일

- `server/analytics/reviewer.mjs` (신규), `server/analytics/stamps.mjs` (신규, 원장 분류 공용)
- `server/analytics/kpi.mjs`: `applicationRows({reviewer})`, 선정율·체험 완료율·리뷰 제출율을 리뷰어 본인에게 공개
- `app/reviewer/Analytics.tsx` (신규), `app/reviewer/Workspace.tsx`(/my/stats에 연결)

## 07-E 변경 파일

- `server/analytics/admin.mjs` (신규): 10개 영역, 내보내기, 운영 비용·월 예산, 작업함 `data_quality` 원천
- `server/admin-console.mjs`: 분석 라우트 등록(Phase 06 전수 권한 점검 대상)
- `app/admin/Analytics.tsx` (신규), `app/admin/model.ts`(SECTIONS), `app/admin/pages.tsx`
- `tests/admin-browser.test.mjs`: 최고 관리자 메뉴 기대값에 `/admin/analytics` 추가
- 문서: `ADMIN_ANALYTICS.md`, `REWARD_COST_ANALYTICS.md`, `DATA_QUALITY_POLICY.md`

## 07-F 변경 파일

- `server/http-results.mjs` (신규): `FileResult`(바이너리 응답), `AfterCommit`(커밋 뒤 실행). `server/http.mjs`가 처리
- `server/reports/pdf.mjs` (신규): 로컬 Chromium DevTools 프로토콜로 A4 PDF, 동시 2건·30초 제한, 없으면 503
- `server/reports/template.mjs` (신규): 스냅샷 → 이스케이프된 HTML, Pretendard 내장
- `server/reports/recommend.mjs` (신규): 규칙 기반 재진행 제안 `rec-2026.12-v1`
- `server/reports/reports.mjs` (신규): 보고서 생성·목록·스냅샷·PDF·CSV, 다운로드 기록·한도, 운영자 이력
- `server/analytics/business.mjs`: 캠페인 분석 응답에 `recommendations`
- `server/business-campaigns.mjs`: 복제 감사 로그 `campaign.clone`
- `server/admin-console.mjs`: `GET /admin/console/reports`(`report.read`)
- `app/business/Analytics.tsx`: 제안 패널, 결과 보고서 패널, 기간·비교 보고서 만들기; `Work.tsx`: 복제 화면 `quota` 미리 채움
- `app/admin/Analytics.tsx`: 보고서 이력 탭; `app/analytics/analytics.css`: `an-recs`
- 문서: `REPORT_GENERATION.md`, `REPORT_ACCESS_POLICY.md`

07-F 중 발견해 고친 것: `/admin/console/reports` 핸들러가 운영자 여부를 직접 검사하지 않아 사업자 계정이 전체 이력을 볼 수 있었다(Phase 06 전수 권한 테스트가 발견). 핸들러에 `requirePermission(actor,'report.read')`를 넣고 07-F 테스트에도 사업자·리뷰어 403을 추가했다.

## 07-G 변경 파일

- `tests/phase07.test.mjs`: 07-G 접근 전수 점검(익명·리뷰어·운영자·소유 조직·다른 조직 × 모든 분석·보고서 경로, 리뷰어 본인 기록, 거부된 요청의 쓰기 없음)
- `tests/phase07-perf.test.mjs` (신규, `npm run test:phase07-perf`): API로 만든 캠페인을 복제해 대량 데이터 구성 후 응답 시간 측정
- `tests/analytics-browser.test.mjs` (신규, `npm run test:analytics-browser`): 분석·보고서·리워드샵·분석 센터를 1440·390px Chromium에서 확인
- `tests/helpers/chromium.mjs`, `tests/helpers/server.mjs`: 기존 테스트 서버를 브라우저로 구동, 긴 준비 뒤 keep-alive 재설정 1회 재시도
- `server/analytics/admin.mjs`: 콘텐츠 영역 1차 제출 시각을 revision 1 조인으로(1만 신청 1.4초 → 87ms), 검수 결정 수를 SQL에서 집계, 큰 배열 펼침 제거
- 문서: `ANALYTICS_PLATFORM.md`, `ANALYTICS_DATA_MODEL.md`, `PHASE_07_REPORT.md` 신규; README, CLAUDE.md, ARCHITECTURE, DATABASE_SCHEMA, API_SPEC, DEVELOPMENT_ROADMAP 갱신

## 설계 결정

- 새 권한 5개는 기존 역할에 마이그레이션으로 부여: SUPER_ADMIN 전부, OPERATIONS_MANAGER·ANALYST는 분석·내보내기·보고서 이력, CAMPAIGN_MANAGER는 분석 보기, REWARD_MANAGER는 분석 보기와 비용 보기·등록.
- 사업자 분석 경로는 관리자 권한 매핑에 넣지 않았다(관리자 403). 관리자는 콘솔 분석 센터를 쓴다.
- 비용·예산·리포트·내보내기 이력 테이블은 모두 append-only 트리거를 단다. 정정은 반대 금액 행을 추가한다.

## 테스트 결과

| 명령 | 결과 |
| --- | --- |
| `npm run typecheck` | 통과 |
| `npm test` | 9/9 통과 |
| `npm run test:phase02`, `test:phase03` | 통과 |
| `npm run test:phase04` | 2/2 통과 (009 마이그레이션 적용 포함) |
| `npm run test:phase06` | 8/8 통과 |
| `npm run test:phase07` | 11/11 통과 (07-A 2, 07-B 3, 07-C 1, 07-D 1, 07-E 2, 07-F 1 — 실제 Chromium PDF를 pdftotext·pdfinfo·pdffonts로 확인, 07-G 접근 전수 1) |
| `npm run test:phase07-perf` | 1/1 통과 (500개 캠페인·1만 신청에서도 모든 응답 600ms 이하) |
| `npm run test:analytics-browser` | 1/1 통과 (1440·390px) |
| `npm run test:phase06` | 8/8 통과 (07-E 라우트 포함 전수 점검) |
| `npm run test:admin-browser` | 1/1 통과 (분석 센터 포함) |
| `npm run test:reviewer-browser` | 1/1 통과 (07-D 이후 회귀) |
| `npm run test:business-browser` | 1/1 통과 (07-C 이후 회귀) |

## 차단 요소

없음.

## 다음

Phase 07 범위 완료. main 병합은 사용자 승인 후. Phase 08 인수인계는 `PHASE_07_REPORT.md` J절.
