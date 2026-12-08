# Phase 07 구현 보고 · Analytics & Reporting

작업 브랜치 `claude/modest-franklin-4zthd1`(세션 지정 브랜치. 제안된 `feature/phase-07-analytics-reporting`은 쓰지 않음). main 병합은 하지 않았다. 진행 기록은 [PHASE_07_PROGRESS.md](PHASE_07_PROGRESS.md).

## A. 인수인계 분석

- Phase 06까지 개발 서버(Node + PGlite, 마이그레이션 001~008)에 캠페인·신청·체험·리뷰·검수·스탬프 원장·리워드 교환·관리자 콘솔이 있었다. 분석은 캠페인 단위 결과 보고(`/business/reports/:id`)와 관리자 대시보드 카운트뿐이었다.
- Phase 05(리워드샵) 보고서는 저장소에 없다. 리워드 핵심(상품·재고·교환·환급 원장)은 06-C에서 서버에 있었으나 리뷰어 화면 `/rewards`는 로컬 모드에서도 데모 localStorage를 쓰고 있었다. 07-A에서 서버 API로 연결했다. 옵션별 재고·배송형 리워드·위시리스트·브랜드 제휴 상품·스탬프 소멸·정책 버전은 여전히 없다(진행 기록 표 참고).
- 수집하지 않는 데이터: 방문·세션 추적, SNS 조회·반응, 매출·결제. 이에 의존하는 지표는 만들지 않았다.

## B. 단계별 상태

| 단계 | 상태 | 내용 |
| --- | --- | --- |
| 07-A Phase 05 점검·리워드 서버 연동 | 구현 및 검증 완료 | `/rewards`·`/my/redemptions` 서버 연결(데모 대체 없음), 내부 단가와 교환 시점 스냅샷, 읽기 전용 정합성 점검 |
| 07-B 공통 KPI 엔진·기간·비교 | 구현 및 검증 완료 | 지표 9종(`kpi-2026.12-v1`), KST 반열림 기간·프리셋·이전 기간, 가중·단순 평균, 손 계산 시나리오 테스트 |
| 07-C 사업자 분석 | 구현 및 검증 완료 | 대시보드·캠페인 상세·비교·비용 입력·CSV, 조직 격리 |
| 07-D 리뷰어 분석 | 구현 및 검증 완료 | 기간별 내 활동, 스탬프 출처, 월별 기록·월간 리포트, CSV |
| 07-E 운영자 분석 센터 | 구현 및 검증 완료 | 10개 영역, 운영 비용·월 예산, 미사용 스탬프 잠재 비용(추정), 데이터 정합성·작업함 연동 |
| 07-F 보고서·추천 | 구현 및 검증 완료 | 스냅샷, 실제 PDF(Chromium), CSV, 다운로드 기록·한도, 재진행 제안, 복제 감사, 운영자 이력 |
| 07-G 접근·성능·통합 테스트, 문서 | 구현 및 검증 완료 | 역할·조직 전수 점검, 1만 신청 성능 측정, 분석 브라우저 테스트, 문서 |

보류·차단 없음. 운영 배포·실제 인증·결제는 범위 밖이라 하지 않았다.

## C. 지표

| 지표 | 공식 | 대상 |
| --- | --- | --- |
| 모집 경쟁률 | 유효 신청자 ÷ 모집 목표 | 사업자·운영자 |
| 모집 충족률 | 선정 ÷ 모집 목표 | 사업자·운영자 |
| 선정율 | 선정 ÷ 유효 신청자 | 전체 |
| 체험 완료율 | 체험 완료 ÷ 체험 이행 대상(활동 예외 제외) | 전체 |
| 리뷰 제출율 | 1회 이상 제출 ÷ 리뷰 의무 대상 | 전체 |
| 리뷰 승인율 | 승인 ÷ 제출 | 사업자·운영자 |
| 검수 완료 기준 승인율 | 승인 ÷ (승인+반려) | 운영자 |
| 선정자 대비 승인 완료율 | 승인 ÷ 체험 이행 대상 | 사업자·운영자 |
| 마감 준수율 | 마감 전 1차 제출 후 승인 ÷ 마감 도래 또는 승인 대상 | 전체 |

분모 0은 계산 불가(null). 리뷰 1건은 재제출이 있어도 1건이고 URL은 따로 센다. 비율은 캠페인 코호트(모집 시작 또는 리뷰 마감이 기간에 속한 캠페인), 추이는 이벤트 시각 기준. 자세한 포함·제외는 [KPI_DEFINITIONS.md](KPI_DEFINITIONS.md).

만들지 않은 지표: 방문자·DAU/MAU·이탈률, SNS 조회, 매출·ROAS·ROI·ARPU·LTV·유료 재구매율, 리뷰 긍정도·평점 기반 성과.

## D. 소스와 DB

- 마이그레이션 `009_analytics_reporting.sql`(신규, 001~008 수정 없음): 권한 5종, 캠페인 비용, 운영 비용, 월 예산·이력, 단가 열, 보고서 스냅샷·렌더·다운로드, 내보내기 기록, 인덱스, append-only 트리거. [ANALYTICS_DATA_MODEL.md](ANALYTICS_DATA_MODEL.md)
- 서버 신규: `server/analytics/{period,kpi,stamps,quality,exports,business,reviewer,admin}.mjs`, `server/reports/{pdf,template,recommend,reports}.mjs`, `server/http-results.mjs`
- 서버 변경: `http.mjs`(라우트 등록, 파일 응답, 커밋 뒤 작업), `admin-console.mjs`, `admin-permissions.mjs`, `rewards.mjs`(단가), `business-campaigns.mjs`(복제 감사)
- 화면 신규: `app/analytics/{charts.tsx,analytics.css}`, `app/business/Analytics.tsx`, `app/reviewer/{Analytics,Rewards}.tsx`, `app/admin/Analytics.tsx`; 변경: 사업자 포털 메뉴·보고서 탭·복제 폼, 리뷰어 워크스페이스, 관리자 메뉴
- 규모: 기준 커밋 대비 48개 파일, +4,040줄(07-G 커밋까지).

## E. 보고서

- 종류: 중간, 최종(완료 캠페인만), 캠페인 비교(2~5개), 기간 성과.
- 스냅샷은 만든 시각의 수치·지표 정의·지표 버전을 저장하고 바뀌지 않는다. id는 무작위 UUID, 조직 밖에서는 404, 공개 링크 없음.
- PDF: 로컬 헤드리스 Chromium의 `Page.printToPDF`, A4, Pretendard 내장, 쪽 번호. 브라우저가 없으면 503과 실패 기록. 테스트가 `pdftotext`(한글 본문·이스케이프된 제목·지표 정의·2차 활용 안내 포함, 리뷰어 정보 없음), `pdfinfo`(A4), `pdffonts`(Pretendard 내장)로 실제 파일을 확인한다.
- CSV: 긴 형식, BOM·CRLF, 수식 차단.
- 기록·한도: 생성 조직당 60분 20개, 다운로드 사용자당 10분 30번, 감사 `report.generate`·`report.download`.
- 재진행 제안 `rec-2026.12-v1`: 경쟁률·충족률·체험 완료율·제출율·마감 준수율·보완 비율·채널별 승인 콘텐츠 규칙. 근거 수치 표시, 유효 신청 5명 미만이면 판단 보류, 자동 적용 없음(복제 폼 인원만 미리 채움).
- [REPORT_GENERATION.md](REPORT_GENERATION.md), [REPORT_ACCESS_POLICY.md](REPORT_ACCESS_POLICY.md)

## F. 테스트 (이 브랜치 마지막 실행, Linux, Node 22, Chromium 153)

| 명령 | 결과 |
| --- | --- |
| `npm run typecheck` | 통과 |
| `npm test` | 9/9 통과 |
| `npm run test:phase02` / `test:phase03` / `test:phase04` | 1/1 / 1/1 / 2/2 통과 |
| `npm run test:phase06` | 8/8 통과 |
| `npm run test:phase07` | 11/11 통과 (07-A 2, 07-B 3, 07-C 1, 07-D 1, 07-E 2, 07-F 1, 07-G 접근 전수 1) |
| `npm run test:phase07-perf` | 1/1 통과 (기본 151개 캠페인·3천 신청. 500개·1만 신청으로도 실행해 통과) |
| `npm run test:business-browser` / `test:reviewer-browser` / `test:admin-browser` | 각 1/1 통과 |
| `npm run test:analytics-browser` | 1/1 통과 (1440·390px) |

1만 신청 측정(로컬 PGlite): 사업자 대시보드 436ms, 캠페인 상세 23ms, 비교 14ms, 캠페인 CSV 378ms, 기간 보고서 생성 417ms, 리뷰어 26ms, 운영자 영역 5~564ms. 측정 중 콘텐츠 영역이 1.4초 걸리는 원인(1차 제출 시각 상관 서브쿼리)을 찾아 87ms로 줄였다.

실행하지 않은 것: 실제 PostgreSQL 서버(PGlite만), Windows·macOS의 Chrome 경로, Safari·Firefox, 스크린리더 실기기, 동시 다수 사용자 부하.

테스트 중 발견해 고친 문제: `/admin/console/reports` 핸들러가 운영자 여부를 직접 검사하지 않아 사업자 계정이 전체 보고서 이력(메타데이터)을 볼 수 있었다. Phase 06 전수 권한 테스트가 찾았고, 핸들러 권한 검사와 회귀 테스트를 추가했다. 이 브랜치는 배포된 적이 없다.

## G. 사용법

```bash
npm run dev:phase02
```

- 사업자: 개발 계정 선택 → `active-business` → 사업자 센터 › 성과 분석. 캠페인 › 보고서 탭에서 재진행 제안과 결과 보고서(PDF·CSV).
- 리뷰어: `rookie` 등 → 마이페이지 › 활동 통계, 리워드샵.
- 운영자: `operator`(최고 관리자) 또는 `analyst` → 관리자 콘솔 › 분석 센터(보고서 이력 탭 포함). 비용·예산은 `cost.read` 권한자만.
- PDF에는 Chromium이 필요하다. 자동으로 찾지 못하면 `STAMPY_CHROME=/경로/chromium`을 지정한다.

## H. Git과 배포

| 커밋 | 내용 |
| --- | --- |
| `c062723` | fix(rewards): connect reviewer rewards to backend |
| `65a2342` | feat(analytics): implement shared metric aggregation |
| `5ec3d65` | feat(business): add campaign analytics dashboard |
| `c222d38` | feat(reviewer): expand personal activity analytics |
| `d0aebef` | feat(admin): implement platform analytics center (리워드·비용 분석 포함) |
| `5dc44d1` | feat(reports): generate campaign PDF/CSV reports with rerun recommendations |
| `2531d99` | test(analytics): verify metrics and access isolation |
| 다음 커밋 | docs(analytics): document phase 07 implementation (이 문서) |

원격 `claude/modest-franklin-4zthd1`에 푸시했다. main 병합·PR 생성·배포는 하지 않았다(승인 필요). GitHub Pages 공개 데모 빌드에는 영향이 없다.

## I. 남은 문제

- Phase 05 미구현(옵션별 재고, 배송형 리워드, 위시리스트, 소멸, 정책 버전)은 그대로다.
- 앱 시계(리뷰 제출)와 DB 시계(결정·원장)가 섞여 있다. 테스트 시계를 앞당기면 순서가 뒤집혀 평균 시간에서 빠진다. 실제 운영에서는 두 시계가 같지만, 장기적으로 한쪽으로 통일하는 편이 낫다.
- PDF 렌더 결과(bytea)의 보존 기간·정리 정책이 없다(append-only). 운영 결정 필요.
- 렌더링은 서버 프로세스 안에서 동시 2건이다. 사용량이 늘면 작업자 큐로 옮긴다.
- 분석은 요청마다 원천을 다시 읽는다. 1만 신청에서 0.6초 이하였지만 그 이상은 SQL 집계 이전이나 읽기 복제본이 필요하다.
- 운영 비용·예산 입력은 수동이다. 회계 장부와의 대사는 하지 않는다. 미사용 스탬프 잠재 비용은 운영 추정치이며 회계상 부채가 아니다.
- 분석 화면은 활동 예외로 빠진 인원 수만 보여 주고 예외 사유는 보여 주지 않는다.

## J. Phase 08 인수인계 (디자인·UX)

| 구분 | 내용 |
| --- | --- |
| 새 화면 | 사업자 성과 분석(`/business/analytics`), 캠페인 보고서 탭의 성과·제안·결과 보고서 패널, 리뷰어 활동 통계(`/my/stats`)·로컬 리워드샵(`/rewards`, `/rewards/:id`, `/my/redemptions`), 관리자 분석 센터(`/admin/analytics`, 11개 탭), PDF 보고서 템플릿 |
| 흐름 | 기간 선택 → 지표 확인 → 캠페인 비교(체크박스 2~5개) → 보고서 만들기 → PDF·CSV 내려받기; 제안 → 복제 화면(인원 미리 채움) → 직접 저장; 운영 비용·예산 입력(정정은 음수 행) |
| 공통 컴포넌트 | `app/analytics/charts.tsx`: `MetricTiles`(지표 정의 펼치기·비교 표시), `Bars`, `TrendCharts`(작은 배수 막대, 막대 폭 최대 32px, 각 차트 아래 데이터 표), `ChannelTable`, `Panel`, `Notes`, `PeriodNote` |
| 토큰 | `an-` 접두어 CSS는 DESIGN.md 토큰만 사용(ink·ink-2 글자, grape 단색 막대, lav-l 트랙, ivory 패널, ok·warn 상태 테두리). 글자 12/13/14/16/18/21, 간격 4/8/12/16/24 |
| 접근성 | 모든 차트에 같은 값의 표·텍스트가 있다. 상태 배지는 글자(주의·좋음·참고)와 함께. 확인 필요: 비교 체크박스 표의 키보드 흐름, `details` 요약의 스크린리더 안내, 다운로드 완료 `role=status` 문구 중복 |
| 모바일 | 390px에서 가로 스크롤 없음(테스트). 넓은 표는 `.an-scroll` 안에서 가로 스크롤되며 첫 열 최소 136px. 개선 후보: 지표 타일 2열 고정, 필터 접기, 보고서 목록 카드형 |
| 성능 | 화면 요청은 한 번에 한 영역. 사업자 대시보드 응답이 1만 신청에서 약 0.3MB(캠페인 목록 포함) → 페이지 나누기 후보. PDF 첫 다운로드는 1~2초(이후 저장본) → 진행 표시 개선 후보 |
| 디자인 부채 | 사업자 센터 CSS(`biz-`)는 기존 별도 팔레트를 쓰고 있어 일괄 수정하지 않았다. 사업자 분석 화면이 관리자 `ConsoleForm`을 재사용한다. 한 화면 `btn-primary` 하나 규칙에 맞춰 분석 버튼은 기본 버튼만 쓴다 |
