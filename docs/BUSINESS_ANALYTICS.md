# 사업자 성과 분석

사업자 센터의 **성과 분석** 메뉴(`/business/analytics`)와 캠페인 **보고서** 탭의 "캠페인 성과"에서 본다. 지표 정의는 [KPI_DEFINITIONS.md](KPI_DEFINITIONS.md)를 따른다.

## API

| 메서드 | 경로 | 내용 |
| --- | --- | --- |
| GET | `/business/analytics?period&from&to&cohort&kind&category&brand_id&venue_id` | 조직 대시보드: 요약 지표(가중·단순 평균), 이전 기간 비교, 단계별 인원, 채널, 이벤트 추이, 캠페인별 지표 |
| GET | `/business/analytics/campaigns/:id` | 캠페인 상세: 지표, 인원, 평균 소요 시간, 일정별 추이, 채널, 승인 콘텐츠 URL, 이전 캠페인 비교, 입력 비용 |
| GET | `/business/analytics/compare?ids=a,b` | 같은 조직의 캠페인 2~5개 비교 |
| POST | `/business/campaigns/:id/costs` | 사업자가 직접 입력하는 비용 기록(`category` product·operation·other, `basis` actual·estimated, `amount`, `memo`, `idempotencyKey`) |
| GET | `/business/analytics/export?dataset=campaigns\|channels\|contents` | CSV 내보내기(`contents`는 `campaign_id` 필요) |

## 데이터 분리

- 모든 조회는 로그인한 사업자 계정의 `organization_id`로 거른다. 다른 조직의 캠페인 ID를 넣으면 404를 돌려주므로, 응답으로 그 캠페인이 있는지 알 수 없다.
- 응답에는 리뷰어 ID, 닉네임, 연락처, 채널 주소, 운영자 메모, 다른 조직의 캠페인 이력이 없다. 승인 콘텐츠는 공개 URL과 채널, 승인 시각만 보여 준다.
- 관리자 계정은 이 경로를 쓸 수 없다(403). 관리자 분석은 콘솔에서 본다.
- 리뷰어 계정과 비로그인 요청은 각각 403과 401이다.

## 화면 구성

- 필터: 기간 프리셋, 직접 선택(시작일·종료일), 집계 대상(모집 시작 코호트·리뷰 마감 코호트), 유형. 브랜드·매장은 상단 범위 선택을 그대로 쓴다.
- 지표 카드: 값, 이전 기간 대비 변화(%p), 단순 평균, 계산 기준(분자·분모·포함·제외).
- 단계별 인원 막대, 인원 상세, 평균 소요 시간.
- 이벤트 추이: 신청, 선정, 체험 완료, 리뷰 1차 제출, 리뷰 승인을 작은 막대 그래프 다섯 개로 나눠 보여 준다. 각 그래프에 표 보기가 있다.
- 채널 표와 캠페인 표. 캠페인 표에서 2~5개를 골라 비교할 수 있다.

## 비용

- 사업자가 입력한 금액만 쓴다. 승인 완료 1명당, 승인 콘텐츠 URL 1건당 금액을 "입력 비용 기준 추정치"로 보여 준다.
- 매출, ROAS, ROI는 계산하지 않는다.
- 기록은 append-only다. 수정이나 삭제 없이 음수 금액으로 정정한다. 같은 멱등 키로 다른 값을 보내면 409를 돌려준다.
- STAMPY 내부 비용(리워드 원가·예산)은 사업자에게 보이지 않는다.

## 콘텐츠 이용

콘텐츠를 볼 수 있다고 해서 2차 마케팅에 활용할 권리가 생기지는 않는다. 화면과 CSV 안내에 이 점을 적는다.

## CSV

- UTF-8 BOM과 CRLF를 쓴다. `=`, `+`, `-`, `@`, 탭, 줄바꿈으로 시작하는 셀에는 앞에 `'`를 붙여 수식으로 실행되지 않게 한다.
- 내보내기 이력(`analytics_export_events`)과 감사 로그(`analytics.export`)를 남긴다.
- 계정마다 10분에 30번까지 내보낼 수 있다. 넘으면 429 `RATE_LIMITED`를 돌려준다.
