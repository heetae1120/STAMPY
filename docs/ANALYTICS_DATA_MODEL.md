# 분석 데이터 모델 (Phase 07)

## 원천 테이블 (기존)

| 지표·화면 | 원천 | 비고 |
| --- | --- | --- |
| 신청·취소·선정 | `applications(status, selected_at, created_at, channel)` | 취소(`cancelled`)는 유효 신청에서 제외 |
| 선정 취소 | `audit_events(action='application.decision', changes.from='selected')` | 한 번 선정됐다가 바뀐 신청 |
| 활동 예외 | `reviewer_activity_exceptions` | 체험·리뷰 의무 분모에서 제외 |
| 체험 | `operations(state, completed_at)` | `completed`가 체험 완료, `no_show`, `disputed` 등 |
| 리뷰 | `reviews(status, revision)`, `review_submissions(revision, content, submitted_at)` | 리뷰 1건 = 제출 단위 1건. 1차 제출은 revision 1 |
| 검수 | `review_decisions(decision, created_at)` | 승인·보완·반려 횟수와 시각 |
| 스탬프 | `stamp_ledger`, `stamp_adjustments`, `reward_redemptions` | 출처 분류는 `server/analytics/stamps.mjs` |
| 리워드 | `reward_items`, `reward_stock_movements`, `reward_redemptions` | 재고·교환 정합성 점검 |
| 운영 처리 | `admin_work_items`, `disputes`, `reviewer_cases` | 대기 건수·처리 시간 |

## 새 테이블·열 (`server/migrations/009_analytics_reporting.sql`)

| 테이블·열 | 용도 | 쓰기 규칙 |
| --- | --- | --- |
| `admin_roles.permissions` += `analytics.read`, `analytics.export`, `cost.read`, `cost.manage`, `report.read` | 분석 권한 | 기존 역할에 추가(004 수정 없음) |
| `campaign_cost_records` | 사업자가 입력한 캠페인 비용(상품·운영·기타, 실제·추정) | append-only, 멱등 키 고유, 정정은 음수 행 |
| `operational_cost_records` | STAMPY 내부 리워드 운영 비용(월, 부담 주체) | append-only, `cost.manage` |
| `reward_budgets`, `reward_budget_versions` | 월 리워드 예산과 변경 이력 | 예산은 버전 검사, 이력은 append-only |
| `reward_items.unit_cost`, `reward_redemptions.unit_cost` | 내부 단가와 교환 시점 스냅샷 | 과거 교환에 소급하지 않음 |
| `generated_reports` | 보고서 스냅샷(조직, 캠페인 id 배열, 종류, 매개변수, 지표 버전, 기준 시각, jsonb) | append-only, id는 무작위 UUID |
| `report_renders` | PDF 렌더 결과(`ready` + bytea 또는 `failed` + 오류) | append-only, `ready ⇔ bytes` 제약 |
| `report_download_events` | 보고서 PDF·CSV 다운로드 | append-only |
| `analytics_export_events` | 분석 CSV 내보내기(범위, 조직, 데이터셋, 매개변수, 행 수) | append-only |

append-only 테이블은 모두 `stampy_append_only()` 트리거로 UPDATE·DELETE를 막는다.

## 인덱스

- 009 추가: `applications(created_at)`, `review_decisions(created_at)`, `review_submissions(submitted_at)`, `campaigns(organization_id, created_at)`, `campaign_cost_records(campaign_id, created_at)`, `operational_cost_records(month)`, `generated_reports(organization_id, created_at DESC)`, `report_renders(report_id, created_at DESC)`, `analytics_export_events(actor_id, created_at DESC)`
- 기존 사용: `applications(campaign_id, status)`, `applications(reviewer_id, created_at)`, `review_decisions(review_id, revision)` 고유, `review_submissions(review_id, revision)` 기본 키, `audit_events(action, created_at DESC)`

## 시각과 시간대

- DB는 `timestamptz`로 저장하고 기간은 `Asia/Seoul` 자정 기준 반열림 `[start, end)`로 자른다. 주는 월요일 시작.
- 리뷰 제출 시각은 앱 시계(`now`)로, 결정·선정·원장은 DB `now()`로 기록된다. 테스트에서 앱 시계를 앞당기면 순서가 뒤집힐 수 있어, 평균 시간에서는 음수 구간을 빼고 품질 점검(`submission_before_experience`)으로 표시한다.

## 계산 위치

비율·인원은 신청 단위 행(`applicationRows`)을 한 번 읽어 Node에서 집계한다. 캠페인 1만 신청 규모에서 사업자 대시보드 약 0.4초, 운영자 영역 최대 약 0.6초(로컬 PGlite, `npm run test:phase07-perf`). 규모가 커지면 기간 조건을 SQL로 더 내리거나 읽기 복제본·집계 테이블을 검토한다(집계 테이블을 둘 경우에도 원천 재계산 검증을 유지).

## 보고서 스냅샷 구조 (`generated_reports.snapshot`)

```text
{ kind, kindLabel, title, organization, metricVersion, recommendationVersion, dataAsOf,
  metrics[], countLabels{}, notes[],
  campaigns[]: { campaign{id,title,state,kind,category,brand,venue,quota,dates}, partial, counts{}, rates{}, durations{},
                 funnel[], channels[], approvedContents, contentNotice, previousCampaign?, costs{}, recommendations[] },
  comparison?: { weighted{}, simple{} },             // comparison
  period?, cohort?, summary?, previous?, funnel?, channels? }   // period
```

리뷰어 식별자, 콘텐츠 URL, 운영자 메모, 내부 단가는 들어가지 않는다.
