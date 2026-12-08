# KPI 정의 (`kpi-2026.12-v1`)

코드: `server/analytics/kpi.mjs`의 `METRICS`, `summarize`, `rates`. 사업자·리뷰어·관리자 화면과 PDF·CSV 리포트는 모두 이 정의 하나를 쓴다. 수식을 바꾸면 `METRIC_VERSION`을 올리고 이 문서를 고친다. 리포트 스냅샷에는 계산할 때의 버전이 남는다.

## 공통 규칙

- **원천**: 서버 DB 기록만 집계한다. 대상 테이블은 `applications`, `operations`, `reviews`, `review_submissions`, `review_decisions`, `reviewer_activity_exceptions`, `audit_events`, `stamp_ledger`이다. 공개 데모 사이트의 활동은 브라우저에만 저장되고 서버로 오지 않는다.
- **분모가 0이면** 값은 `null`이고 화면에는 "계산 불가"로 표시한다. 0%로 표시하지 않는다.
- **정밀도**: 계산 결과는 그대로 보관하고, 화면과 리포트에 표시할 때만 반올림한다. 비율은 소수 첫째 자리, 경쟁률은 소수 둘째 자리까지 보인다.
- **사람과 콘텐츠는 따로 센다**: 리뷰 1건(한 신청의 리뷰)은 제출물 1건이다. 재제출 버전 수와 URL 수가 많아도 마찬가지다. 승인된 URL은 `승인 콘텐츠 URL` 수로 따로 센다. 기준은 최신 승인 제출물의 대표 URL과 추가 URL이다.
- **긍정 리뷰나 높은 평점은 성과 기준으로 쓰지 않는다.** 승인은 체험 사실, 필수 미션, 제공 표기를 확인했다는 뜻이다.

## 사람 단위 집계 (`COUNT_LABELS`)

| 키 | 의미 |
| --- | --- |
| total | 전체 신청 수. 취소 포함 |
| valid | 유효 신청자. `cancelled`를 제외한 신청(applied, reserve, selected, excluded) |
| selected | 현재 `selected` 상태인 신청 |
| selection_cancelled | 감사 로그 `application.decision`의 from이 `selected`였고, 지금은 선정 상태가 아닌 신청 |
| excepted | 선정자 중 운영자가 활동 예외로 기록한 신청(`reviewer_activity_exceptions`) |
| obligated | 체험 이행 대상 선정 = selected − excepted |
| experienced | obligated 중 `operations.state='completed'` |
| no_show / disputed | obligated 중 해당 체험 상태 |
| delayed | obligated 중 체험이 완료되지 않았고 현재 시각이 `experience_end` 이후인 신청 |
| review_obligated | 리뷰 의무 대상 = experienced |
| submitted | review_obligated 중 리뷰를 1회 이상 제출한 인원 |
| submission_versions | 제출 버전 수. 재제출을 포함하며 참고용이다 |
| approved | submitted 중 최종 상태 `approved` |
| decided | approved + rejected |
| pending / in_changes | 검수 대기(submitted), 보완 중(changes) |
| changes_people / changes_requests | 보완 요청을 받은 인원 / 보완 결정 횟수 |
| due_base | review_obligated 중 승인 완료됐거나, 현재 시각이 `review_due` 이후인 인원 |
| on_time | approved 중 1차 제출 시각이 `review_due` 이하인 인원. 리뷰어 성장 지표의 기존 정의와 같다 |

## 지표

| ID | 이름 | 분자 ÷ 분모 | 단위 | 공개 대상 |
| --- | --- | --- | --- | --- |
| competition | 모집 경쟁률 | valid ÷ quota | 배 | 사업자, 관리자 |
| fill_rate | 모집 충족률 | selected ÷ quota ×100 | % | 사업자, 관리자 |
| selection_rate | 선정율 | selected ÷ valid ×100 | % | 사업자, 관리자 |
| experience_rate | 체험 완료율 | experienced ÷ obligated ×100 | % | 사업자, 관리자 |
| submission_rate | 리뷰 제출율 | submitted ÷ review_obligated ×100 | % | 사업자, 관리자 |
| approval_rate | 리뷰 승인율 | approved ÷ submitted ×100 | % | 사업자, 관리자 |
| decided_approval_rate | 검수 완료 기준 승인율 | approved ÷ decided ×100 | % | 관리자 |
| mission_completion | 선정자 대비 승인 완료율 | approved ÷ obligated ×100 | % | 사업자, 관리자 |
| on_time_rate | 마감 준수율 | on_time ÷ due_base ×100 | % | 사업자, 리뷰어(본인), 관리자 |

`approval_rate`의 분모에는 검수 대기와 보완 중인 제출물도 들어간다. 캠페인이 진행 중이면 값이 낮게 보일 수 있다. 그래서 관리자 화면에는 최종 판정만 분모로 쓰는 `decided_approval_rate`도 함께 보여 준다.

## 평균 소요 시간

| 이름 | 기준 |
| --- | --- |
| 선정 → 체험 완료 | `applications.selected_at`부터 `operations.completed_at`까지 걸린 시간의 평균 |
| 체험 완료 → 1차 제출 | `operations.completed_at`부터 1차 `review_submissions.submitted_at`까지 걸린 시간의 평균 |
| 1차 제출 → 승인 | 1차 제출부터 승인 결정 시각까지 걸린 시간의 평균 |

두 시각이 모두 있는 인원만 평균에 넣는다. 끝 시각이 시작 시각보다 앞서는 기록(예: 체험 완료 전에 제출된 리뷰)은 평균에서 빼고, 정합성 점검 `submission_before_experience`로 보고한다. 그런 인원이 없으면 `null`이다.

## 여러 캠페인을 묶을 때

- **가중 평균**(`weighted`): 캠페인마다 분자를 더하고 분모를 더한 뒤 나눈다. 큰 캠페인의 영향이 크다. 대시보드의 기본값이다.
- **단순 평균**(`simple`): 캠페인별 비율의 산술 평균이다. 그 지표를 계산할 수 있는 캠페인만 넣고, 몇 개 캠페인으로 계산했는지 함께 표시한다.

## 기간과 집계 방식

- 시간대는 Asia/Seoul(UTC+9)이다. 모든 기간은 [시작, 끝) 반열림 구간이고, 주는 월요일에 시작한다.
- 프리셋: 오늘, 어제, 최근 7일, 최근 30일, 이번 주, 지난주, 이번 달, 지난달, 최근 3개월(이번 달 포함 3개 달력 월), 직접 선택(최대 1년, 끝 날짜 포함), 전체 기간.
- **캠페인 코호트 집계**: 기간 안에 모집을 시작한 캠페인(`cohort=recruit`)이나, 리뷰 마감이 기간 안에 있는 캠페인(`cohort=ended`)을 고른다. 고른 캠페인의 모든 기록으로 위 지표를 계산한다. 비율 지표는 이 방식으로만 계산한다.
- **이벤트 집계**: 기간 안에 일어난 신청, 선정, 체험 완료, 리뷰 1차 제출, 리뷰 승인 건수를 시각 기준으로 센다(`TREND_EVENTS`). 추이 그래프와 기간 비교 건수에 쓴다.
- **추이 버킷**: 62일 이하는 일, 190일 이하는 주(월요일 시작), 그보다 길면 월이다. 이벤트가 없는 버킷은 0으로 표시한다.

## 비교

- 이전 기간: 일·주·월 프리셋은 직전 달력 단위(전일, 전주, 전월)다. 최근 3개월은 직전 3개월이다. 나머지는 바로 앞의 같은 길이 기간이다. 전체 기간은 비교하지 않는다.
- 이전 캠페인: 같은 조직의 같은 브랜드나 매장에서 이 캠페인보다 먼저 모집을 시작한 캠페인 중 가장 최근 것이다(07-C).
- 보여 주는 값은 절대 차이(`delta`), 상대 변화율(`pct`), 비율 지표의 %p 차이(`pp`)다. 이전 값이 0이면 `pct`는 `null`이다. 0에서 무한대로 늘었다고 표시하지 않는다. 어느 한쪽이 계산 불가면 비교값도 모두 `null`이다.
- 현재 기간이 끝나지 않았으면 `partial: true`이고 화면에 "진행 중인 기간"이라고 표시한다.

## 계산하지 않는 지표

추적 장치가 없으므로 DAU·MAU·방문자 수·이탈률은 계산하지 않는다. 결제와 매출 데이터가 없으므로 ROAS·ROI·매출·ARPU·LTV·유료 재구매율도 계산하지 않는다. SNS 조회 수는 크롤링이나 유료 API로 가져오지 않는다.
