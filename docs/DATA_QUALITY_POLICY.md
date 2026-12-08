# 데이터 품질 정책

코드는 `server/analytics/quality.mjs`(`QUALITY_CHECKS`, `qualityReport`)에 있다. 화면은 관리자 분석 센터의 **데이터 정합성** 영역이다.

## 원칙

1. 모든 점검은 읽기 전용 SQL이다. 자동으로 고치거나 지우거나 덮어쓰지 않는다.
2. 발견한 문제는 기존 절차로 처리한다. 스탬프 보정, 재고 조정, 분쟁, 캠페인 운영 화면을 쓰며, 모두 감사 로그가 남는다. 원장·재고 불일치를 직접 UPDATE로 맞추지 않는다.
3. 오류 등급 점검에 결과가 있으면 작업함에 `data_quality` 항목(점검 하나당 하나)이 생긴다. 보려면 `analytics.read` 권한이 필요하다. 결과가 0건이 되면 항목은 저절로 사라진다.
4. 공개 데모 사이트의 활동은 브라우저(localStorage)에만 있고 서버로 오지 않는다. 서버에는 데모 데이터를 가져오는 API가 없다.
5. 개발 시드 기록(브랜드 `Phase 02 시드`, `dev-` 상품)은 "참고" 등급으로 표시한다. 개발 서버에서만 존재한다.

## 점검 목록

| ID | 등급 | 내용 |
| --- | --- | --- |
| over_quota | 오류 | 모집 인원보다 많이 선정됨 |
| missing_stamp_award | 오류 | 승인된 리뷰의 스탬프 지급 행이 없음(보상이 0보다 큰 캠페인) |
| award_amount_mismatch | 오류 | 지급량·캠페인·계정이 캠페인 기준과 다름 |
| negative_balance | 오류 | 계정 잔액이 음수 |
| redemption_ledger_mismatch | 오류 | 교환 차감·환급 행의 금액이나 계정이 교환 기록과 다름 |
| stock_mismatch | 오류 | 상품 재고가 재고 이동 합계와 다름 |
| redemption_stock_mismatch | 오류 | 교환 1건의 재고 차감이 1건이 아니거나, 취소·반려된 교환에 복원 기록이 없음 |
| missing_sticker | 주의 | 승인된 리뷰의 스티커 기록이 없음 |
| approved_without_experience | 주의 | 체험 완료 기록 없이 승인된 리뷰 |
| selection_without_operation | 주의 | 선정 상태와 체험 기록의 존재 여부가 다름 |
| review_without_selection | 주의 | 선정되지 않은 신청에 리뷰가 있음 |
| invalid_channel | 주의 | 캠페인에 없는 채널로 신청됨 |
| decision_before_submission | 주의 | 검수 기록이 제출보다 앞섬 |
| submission_before_experience | 주의 | 1차 제출이 체험 완료보다 앞섬. KPI 평균 소요 시간 계산에서 이 쌍을 뺀다 |
| completed_without_cost | 참고 | 완료된 캠페인에 사업자 입력 비용이 없음 |
| development_fixtures | 참고 | 개발 시드 기록 |

## 지표 계산에서 쓰는 규칙

- 끝 시각이 시작 시각보다 앞서는 기록은 평균 소요 시간에서 뺀다. 음수 시간을 보이지 않는다.
- 분모가 0이면 값은 `null`이다.
- 테스트 환경에서는 앱 시계와 DB `now()`가 달라 일부 기록의 순서가 뒤바뀐다. 운영 환경에서는 두 시계가 같다.
