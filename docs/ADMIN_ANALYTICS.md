# 관리자 분석 센터

화면은 콘솔 `/admin/analytics`(운영 › 분석 센터)이다. 서버 코드는 `server/analytics/admin.mjs`이고, 모든 수치는 서버 DB 기록에서 계산한다.

## 권한

| 권한 | 할 수 있는 일 | 기본 부여 역할 |
| --- | --- | --- |
| `analytics.read` | 분석 센터 보기(비용 영역 제외) | SUPER_ADMIN, OPERATIONS_MANAGER, CAMPAIGN_MANAGER, REWARD_MANAGER, ANALYST |
| `analytics.export` | 화면별 CSV 내보내기 | SUPER_ADMIN, OPERATIONS_MANAGER, ANALYST |
| `cost.read` | 비용·예산 영역 보기, 리워드 원가, 미사용 스탬프 잠재 비용 보기 | SUPER_ADMIN, REWARD_MANAGER |
| `cost.manage` | 운영 비용 기록과 월 예산 등록·수정 | SUPER_ADMIN, REWARD_MANAGER |
| `report.read` | 사업자 결과 보고서 생성 이력 보기(07-F) | SUPER_ADMIN, OPERATIONS_MANAGER, ANALYST |

- 권한은 `migration 009`에서 기존 역할에 부여했다.
- 서버 가드(`admin(method, pattern, permission, fn)`)가 라우트마다 권한을 확인한다.
- Phase 06의 라우트 전수 점검 테스트가 새 라우트도 자동으로 검사한다.

## API

| 메서드 | 경로 | 권한 |
| --- | --- | --- |
| GET | `/admin/console/analytics?section=&period=&from=&to=` | analytics.read (`section=costs`는 cost.read도 필요) |
| GET | `/admin/console/analytics/export?section=` | analytics.export |
| POST | `/admin/console/costs` | cost.manage |
| PATCH | `/admin/console/budgets/:YYYY-MM` | cost.manage (`version` 필요) |

## 영역

| section | 내용 | 집계 기준 |
| --- | --- | --- |
| growth | 공개된 캠페인, 신청, 신청한 리뷰어 수(중복 제외), 캠페인을 공개한 조직 수, 추이 | 이벤트 시각. 가입·DAU·MAU·방문자·이탈률은 추적 장치가 없어 만들지 않는다. 개발 계정은 실제 가입으로 보지 않는다 |
| retention | 첫 신청 월로 묶은 리뷰어가 +1·+2·+3개월에 다시 신청한 비율(최근 6개 묶음) | 아직 오지 않은 달은 비운다. 진행 중인 달은 따로 표시한다 |
| business | 조직별 공개 캠페인 수와 재진행 여부, 재진행률 | 재진행: 앞선 캠페인의 모집 마감 이후 같은 조직이 다시 모집을 시작한 경우. 분모는 모집 마감이 지난 캠페인이 있는 조직 |
| segments | 카테고리, 지역, 유형별 KPI | 모집 시작 코호트, 가중 평균 |
| content | 승인 리뷰와 URL, 채널별, 첫 제출 승인 비율, 평균 제출 버전, 검수 결정 수 | 승인 시각. 조회 수는 수집하지 않는다 |
| stamps | 원장 구분별 합계(기간, 이전 기간, 전체), 월별 추이, 미사용 스탬프, 잔액 보유 계정 수 | [REWARD_COST_ANALYTICS.md](REWARD_COST_ANALYTICS.md) |
| rewards | 상품별 교환 상태, 재고, 지급 대기, 평균 지급 시간. 원가는 cost.read 권한자만 본다 | 요청 시각 |
| costs | 최근 6개월 예산, 리워드 교환 원가, 운영 비용, 미배분, 추정, 사용률 | [REWARD_COST_ANALYTICS.md](REWARD_COST_ANALYTICS.md) |
| operations | 검수 평균·대기, 모집 마감 이후 첫 선정 처리까지 걸린 시간, 문의, 분쟁, 지급 대기 | 목표 시간이 없으므로 지연이나 위반을 판정하지 않는다 |
| quality | 정합성 점검 결과 | [DATA_QUALITY_POLICY.md](DATA_QUALITY_POLICY.md) |

## 지키는 것

- 응답에 리뷰어 ID나 연락처를 넣지 않는다. 묶음별 인원 수만 보여 준다.
- 비활동, 운영 통계, 분쟁 건수만으로 자동 제재하지 않는다. 이 화면은 어떤 기록도 바꾸지 않는다.
- 데이터 품질 문제를 자동으로 고치지 않는다. 오류 등급 점검에 결과가 있으면 작업함의 `data_quality` 항목으로 알린다.
- CSV는 내보내기 이력(`scope=admin`)과 감사 로그에 남는다. 속도 제한은 10분에 30회다.
