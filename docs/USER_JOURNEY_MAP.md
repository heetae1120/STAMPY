# 사용자 여정 지도

네 사용자 유형이 STAMPY에서 지나가는 길, 각 단계의 화면, Phase 08에서 바뀐 점, 그리고 그 길을 확인하는 검사를 정리한다.

두 가지 실행 형태가 있다.

- **공개 사이트**(GitHub Pages): 서버가 없는 데모 저장소. 화면에 데모라고 표시된다.
- **로컬 서버**(`npm run dev:phase02`): PGlite DB와 API. 개발 계정으로 역할을 바꾼다.

여정 QA는 로컬 서버를 기준으로 한다. 실제 데이터가 흐르는 곳이 로컬 서버이기 때문이다.

## VISITOR (로그인 전)

| 단계 | 화면 | 하는 일 | Phase 08 변화 | 확인 |
| --- | --- | --- | --- | --- |
| 1. 알기 | `/` | 슬로건, 마스코트, 보물지도 | 지도 섬 숫자가 서버 모집 중 체험단 수. 섬을 누르면 그 분류로 거른 목록 | phase08-browser |
| 2. 둘러보기 | `/experiences` | 검색·분류·방식·정렬 | 기본 필터 4개 + 상세 필터 접기, 적용 필터 칩, 결과 수, 빈 결과 안내 | phase08-browser, reviewer-browser |
| 3. 살펴보기 | `/experiences/:id` | 제공 내용, 일정, 미션, 위치 | 사진 또는 섬 색 대체 이미지, 상태 안내, 빈 구역 숨김 | phase08-browser |
| 4. 신청하려면 | 상세 → 신청 폼 | 로그인 필요 안내 | 로컬에서는 개발 리뷰어 선택 링크. 실제 로그인은 범위 밖 | 수동 |

막히는 곳과 대응:

- 조건에 맞는 체험단이 없을 때: `StateView`가 "전체 보기"와 "모집 예정 보기"를 제안한다.
- 서버 오류일 때: 오류와 다시 시도 버튼을 보인다. 데모 숫자로 대신하지 않는다.

## REVIEWER

| 단계 | 화면 | 하는 일 | Phase 08 변화 | 확인 |
| --- | --- | --- | --- | --- |
| 1. 찾기 | `/experiences`, `?view=recommended`, `?view=map` | 필터, 추천, 지도 | 빠른 필터 한 줄, 목록/지도 탭 | reviewer-browser |
| 2. 찜 | 카드·상세의 찜 버튼 | 나중에 보기 | 찜 목록을 불러오기 전에는 버튼을 숨김(잘못된 "찜 안 함" 표시 방지) | reviewer-browser |
| 3. 신청 | 상세 → 신청 폼 | 채널·주소·동의 | 모바일 "신청하러 가기" 버튼, 폼으로 포커스 이동 | phase02 API 테스트 |
| 4. 선정 확인 | `/my`, `/my/experiences`, `/my/notifications` | 결과·일정 확인 | 대시보드에 할 일·알림·숫자 요약 | reviewer-browser |
| 5. 체험·제출 | `/my/experiences/:id`, `/my/calendar` | 일정 확인, 리뷰 URL 제출 | 단계 상태 색(`stageTone`) | phase03 API 테스트 |
| 6. 승인·적립 | `/my`, `/my/stamps` | 스탬프 확인 | **서버 승인 기록이 새로 생겼을 때 한 번만** 도장 연출, Esc로 닫기 | phase08-browser |
| 7. 모으기 | `/my/stickerbook`, `/my/stats` | 스티커·업적·통계 | 통계 숫자 타일 + 막대, 업적 진행도 | analytics-browser |
| 8. 교환 | `/rewards`, `/my/redemptions` | 리워드 교환 | 잔액 요약, 부족·품절 사유 표시, 현금 가치 없음 안내 | analytics-browser |

## BUSINESS

| 단계 | 화면 | 하는 일 | Phase 08 변화 | 확인 |
| --- | --- | --- | --- | --- |
| 1. 시작 | `/business` | 오늘 할 일, 진행 중 캠페인 | 숫자 요약, 단계별 건수 퍼널(신청 → 선정 → 체험 → 제출 → 승인), 할 일 상태, 일정 | business-browser |
| 2. 매장 | `/business/venues` | 매장 등록 | (변화 없음) | business-browser |
| 3. 만들기 | `/business/campaigns/new` | 5단계 마법사 | (변화 없음. 단계 이동 시 제목으로 포커스, 입력 유지는 기존 동작) | business-browser |
| 4. 운영 | `/business/campaigns/:id` | 신청자 선정, 일정, 제출물 | 서버 상태 기준 일정 타임라인, 감사 기록을 사람이 읽는 이름으로 | business-browser |
| 5. 결과 | `?tab=report`, `/business/analytics` | 보고서, 비교 | 넘치는 표를 키보드로 스크롤 | analytics-browser |
| 6. 서비스 | `/business/services` | 견적 문의 | 견적 표, 공개 견적 폼 버튼은 보조 스타일(화면당 기본 버튼 1개) | business-browser |

## ADMIN

| 단계 | 화면 | 하는 일 | Phase 08 변화 | 확인 |
| --- | --- | --- | --- | --- |
| 1. 상황 파악 | `/admin` | 대기 업무, 최근 작업 | 지표 숫자 Fredoka, 최근 작업이 사람이 읽는 이름(원래 코드는 `title`) | admin-browser |
| 2. 처리 | `/admin/inbox` | 승인·반려·보류 | 상태 배지 색을 상태 토큰으로 통일, 패널 제목 링크 40px | admin-browser |
| 3. 캠페인 | `/admin/campaigns` | 검토, 이력 | 이력 작업 이름 번역 | admin-browser |
| 4. 리워드·지원 | `/admin/rewards`, `/admin/support` | 재고, 문의, 분쟁 | 넘치는 표 키보드 스크롤 | admin-browser |
| 5. 콘텐츠 | `/admin/content` | 배너 게시 | 게시한 배너는 목록 결과와 함께 나타나 화면이 밀리지 않음 | 수동 + 성능 측정 |
| 6. 감사 | `/admin/audit` | 기록 조회 | 사람이 읽는 이름 + 원래 코드 | admin-browser |
| 7. 분석 | `/admin/analytics` | 지표, 비용 | (Phase 07 그대로) | analytics-browser |

자동화 규칙은 Phase 06 그대로다. 표시와 중복 없는 알림만 하고, 승인·반려 같은 판단은 사람이 한다.

## 여정 사이 연결

- 리뷰어가 제출하면 → 사업자 운영 화면의 "제출" 건수와 할 일이 바뀐다.
- 운영자나 사업자가 승인하면 → 서버 원장에 `리뷰 미션 승인` 행이 생긴다. 리뷰어가 다음에 `/my`를 열면 도장 연출이 한 번 나온다.
- 운영자가 배너를 게시하면 → 리뷰어·사업자 체험단 목록에 보인다.

이 연결은 `tests/helpers/server.mjs`의 `standardCampaign`(신청 → 선정 → 제출 → 승인)과 `phase08-browser` 테스트로 끝까지 확인한다.
