# 분석·리포트 플랫폼 (Phase 07)

리뷰어·사업자·운영자가 각자 볼 수 있는 범위에서 실제 서버 기록을 집계해 보는 기능 전체를 정리한다. 지표 공식은 `KPI_DEFINITIONS.md`, 저장 구조는 `ANALYTICS_DATA_MODEL.md`를 본다.

## 원칙

- **서버 기록만 집계한다.** 신청·선정·체험·리뷰·검수·원장·교환·감사 기록(PGlite/PostgreSQL)이 원천이다. 공개 데모 사이트(GitHub Pages, localStorage)의 활동은 서버로 오지 않으므로 통계에 들어가지 않는다. 서버 요청이 실패하면 오류를 보여 주고 데모 숫자로 바꾸지 않는다.
- **미리 계산한 KPI를 저장하지 않는다.** 화면을 열 때마다 원천 기록에서 계산한다. 예외는 사업자가 직접 만든 보고서 스냅샷으로, 만든 시각과 지표 버전을 함께 저장한다.
- **수집하지 않는 것은 계산하지 않는다.** 방문자·DAU/MAU·이탈률, SNS 조회·좋아요, 매출·ROAS·ROI·ARPU·LTV는 없다. 개발 계정은 실제 가입자가 아니라고 표시한다.
- **리뷰 내용의 긍정·부정, 평점은 성과 기준이 아니다.** 승인은 체험 사실·필수 미션·제공 표기를 확인했다는 뜻이다.
- **권한과 조직을 서버에서 나눈다.** 사업자는 자기 조직, 리뷰어는 자기 기록, 운영자는 `analytics.*`·`cost.*`·`report.read` 권한 범위만 본다.
- **자동 조치를 하지 않는다.** 데이터 품질 문제는 표시만 하고 고치지 않는다. 재진행 제안은 사업자가 직접 저장해야 반영된다.

## 구성

| 층 | 파일 | 역할 |
| --- | --- | --- |
| 기간 | `server/analytics/period.mjs` | KST 반열림 기간, 프리셋, 이전 기간, 버킷(일·주·월), 비교(차이·%·%p) |
| 지표 엔진 | `server/analytics/kpi.mjs` | 지표 정의 `kpi-2026.12-v1`, 신청 단위 행, 인원 집계, 비율, 가중·단순 평균, 채널, 퍼널, 추이 |
| 스탬프 분류 | `server/analytics/stamps.mjs` | 원장 행을 적립·사용·환급·보정·과거 보정·소멸(항상 0)로 분류 |
| 데이터 품질 | `server/analytics/quality.mjs` | 읽기 전용 정합성 점검. 작업함 `data_quality` 원천 |
| 내보내기 | `server/analytics/exports.mjs` | CSV(BOM·CRLF·수식 차단), 내보내기 기록·한도·감사 |
| 사업자 | `server/analytics/business.mjs` | 대시보드, 캠페인 상세, 비교, 비용 입력, CSV |
| 리뷰어 | `server/analytics/reviewer.mjs` | 내 활동 통계, 월간 리포트, CSV |
| 운영자 | `server/analytics/admin.mjs` | 분석 센터 10개 영역, 운영 비용·예산, CSV |
| 보고서 | `server/reports/*.mjs` | 스냅샷, Chromium PDF, CSV, 재진행 제안, 운영자 이력 |
| 화면 공통 | `app/analytics/charts.tsx`, `analytics.css` | 지표 타일, 막대, 추이(작은 배수), 채널 표, 패널. 모든 차트 뒤에 데이터 표 |
| 화면 | `app/business/Analytics.tsx`, `app/reviewer/Analytics.tsx`, `app/admin/Analytics.tsx` | 역할별 화면 |

## API

| 대상 | 경로 | 권한 |
| --- | --- | --- |
| 사업자 | `GET /business/analytics` (`period, from, to, cohort, kind, category, brand_id, venue_id`) | 사업자, 자기 조직 |
| | `GET /business/analytics/campaigns/:id` (제안 `recommendations` 포함) | 자기 조직 캠페인, 아니면 404 |
| | `GET /business/analytics/compare?ids=a,b` (2~5개) | 자기 조직 |
| | `GET /business/analytics/export?dataset=campaigns|channels|contents` | 자기 조직, 10분 30회 |
| | `POST /business/campaigns/:id/costs` | 자기 조직, 멱등 키, 정정은 음수 행 |
| | `GET/POST /business/report-files`, `GET /business/report-files/:id[/pdf|/csv]` | 자기 조직, 생성 60분 20개, 다운로드 10분 30회 |
| 리뷰어 | `GET /reviewer/analytics` (`period`, `month=YYYY-MM`) | 리뷰어 본인 |
| | `GET /reviewer/analytics/export?type=activity|contents|stamps` | 본인, 10분 30회 |
| 운영자 | `GET /admin/console/analytics?section=…&period=…` | `analytics.read` (비용 영역은 `cost.read`) |
| | `GET /admin/console/analytics/export` | `analytics.export` |
| | `POST /admin/console/costs`, `PATCH /admin/console/budgets/:month` | `cost.manage` |
| | `GET /admin/console/reports` | `report.read` (메타데이터만) |

운영자 계정은 사업자 분석 경로에 403을 받는다(관리자 권한 매핑에 넣지 않음). 운영자는 콘솔 분석 센터를 쓴다.

## 화면

| 역할 | 위치 | 내용 |
| --- | --- | --- |
| 사업자 | 사업자 센터 › 성과 분석 | 기간·집계 대상·유형 필터, 지표 타일(이전 기간 비교), 퍼널, 인원 상세, 기간 중 이벤트 추이, 채널, 캠페인 목록·비교, 기간·비교 보고서 |
| | 캠페인 › 보고서 탭 | 캠페인 성과, 이전 캠페인 비교, 추이, 채널, 승인 콘텐츠(2차 활용 안내), 입력 비용, 재진행 제안, 결과 보고서 |
| 리뷰어 | 마이페이지 › 활동 통계 (`/my/stats`) | 기간별 내 활동, 비율, 스탬프 출처, 스티커, 월별 기록, 월간 리포트, CSV |
| | 리워드샵 (`/rewards`, 로컬 모드) | 서버 원장·재고 기반 교환 |
| 운영자 | 관리자 콘솔 › 분석 센터 | 성장, 재참여, 사업자 재진행, 카테고리·지역, 콘텐츠, 스탬프, 리워드, 비용·예산, 운영 처리, 데이터 정합성, 보고서 이력 |

## 실행과 검증

```bash
npm run dev:phase02
```

개발 계정 선택 화면에서 역할을 고른 뒤 위 화면을 연다. 검증 명령:

| 명령 | 내용 |
| --- | --- |
| `npm run test:phase07` | 기간·공식·실제 API 시나리오, 사업자·리뷰어·운영자 분석, 보고서(실제 PDF 포함), 접근 전수 점검 |
| `npm run test:phase07-perf` | 500개 캠페인·1만 신청에서 모든 분석 응답 시간 측정(`STAMPY_PERF_CAMPAIGNS`로 조절) |
| `npm run build:phase02` 후 `npm run test:analytics-browser` | 1440·390px에서 분석·보고서·리워드샵·분석 센터 화면 |

PDF 검증과 브라우저 테스트는 `STAMPY_CHROME`(Chromium 경로)이 필요하다. PDF 텍스트·용지·글꼴 확인에는 poppler(`pdftotext`, `pdfinfo`, `pdffonts`)를 쓰며, 없으면 해당 확인만 건너뛰고 진단 메시지를 남긴다.

## 관련 문서

[KPI 정의](KPI_DEFINITIONS.md) · [데이터 모델](ANALYTICS_DATA_MODEL.md) · [사업자 분석](BUSINESS_ANALYTICS.md) · [리뷰어 분석](REVIEWER_ANALYTICS.md) · [운영자 분석](ADMIN_ANALYTICS.md) · [리워드·비용](REWARD_COST_ANALYTICS.md) · [데이터 품질](DATA_QUALITY_POLICY.md) · [보고서 생성](REPORT_GENERATION.md) · [보고서 접근](REPORT_ACCESS_POLICY.md) · [Phase 07 보고](PHASE_07_REPORT.md)
