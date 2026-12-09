# Phase 08 진행 기록 — Experience Design & Design System

브랜치 `claude/modest-franklin-4zthd1` · 시작 2026-12-08 · 기준 `83df45d`

각 단계마다 대상 화면, 발견한 문제, 바꾼 디자인과 파일, 적용 토큰, 기존 기능 보존 여부, 브라우저·접근성·성능 결과, 남은 일과 결정을 적는다.

## 08-A 감사 (완료)

- **대상**: 공개 15쪽 + 로컬 서버 31쪽, 7가지 폭(322회 측정), 대표 화면 34장 `docs/phase08/screens/before/`.
- **발견**: P0 0건, P1 8건, P2 13건, P3 5건. 상세는 `docs/UI_UX_AUDIT.md`.
- **바꾼 파일**: 문서만(`docs/UI_UX_AUDIT.md`, 이 파일, 스크린샷).
- **기존 기능**: 변경 없음.
- **결정**
  - 리뷰어(`rv-`)·사업자(`biz-`) 영역의 별도 팔레트를 `base.css` 토큰으로 옮긴다. 구조(React 컴포넌트·API 호출)는 유지하고 CSS와 공용 컴포넌트로 통일한다. 새 프레임워크나 CSS 라이브러리는 들이지 않는다.
  - 로컬(서버) 빌드의 홈은 데모 저장소 대신 서버 캠페인·CMS 배너를 쓴다. 서버 오류 때 데모로 대체하지 않는다.
  - DESIGN.md '적용 범위'에 따라, 이번에 고치는 화면의 위반만 정리하고 나머지 스케일 밖 값은 목록으로 남긴다.

## 08-B 디자인 시스템 · 공용 컴포넌트 (완료)

- **대상**: 전역 토큰, 리뷰어·사업자·로컬 공용 셸, 데이터 상태, 개발용 스타일 가이드.
- **발견→해결**
  - P2-1 영역별 팔레트 → `rv-`·`biz-` 변수와 하드코딩 색을 `base.css` 토큰으로 교체.
  - P2-8 상태 색 → 상태 토큰 세트. `--ok`·`--warn` 글자 사용 3곳을 `*-ink`로 교체(대비 3.86·3.55 → 4.54·5.31).
  - P2-11 로딩·오류 → `DataState`가 `Skeleton`과 `StateView`(권한 없음 구분)를 쓴다.
  - P1-7 리뷰어 탭 3줄·38px → 한 줄 가로 스크롤 탭, 40px.
  - P1-8 운영 화면의 하단 탭바 제거.
  - P2-2 개발 안내 중복 → 상단 띠만 유지.
  - P2-5 사업자 사이드바 배경·데스크톱 메뉴 버튼.
  - P2-9 `/styleguide` → 로컬 빌드 전용, `noindex`, 토큰·컴포넌트 미리보기로 재작성.
  - P1-1·P1-2 320~430 가로 넘침(`minmax(0,1fr)`), P3-2 미리보기 404.
  - P1-5 글꼴 2MB 미리 받기 → 유니코드 범위별 서브셋 92개, preload 제거. P1-6 CLS → `main` 최소 높이를 화면 높이로.
- **토큰**: `--ok-l/bd/ink` 등 상태 7세트, `--fs-12…21`, `--s-1…7`, `--dur-1…3`, `--z-*`, `--tap`.
- **바뀐 파일**: `app/styles/{base,system,art,home,pages}.css`, `app/components/{system.tsx,Layout.tsx}`, `app/pages/Styleguide.tsx`, `app/main.tsx`, `app/business/{business.css,model.tsx,Portal.tsx,Wizard.tsx}`, `app/reviewer/reviewer.css`, `app/phase02/{operations.css,Operations.tsx}`, `scripts/{build-app,serve}.mjs`, `assets/fonts/*`, `DESIGN.md` 토큰 목록.
- **기존 기능**: 마크업·선택자·API 호출 그대로. 테스트 선택자 한 곳(`admin-browser`의 로딩 대기)에 새 스켈레톤을 추가했다(조건 완화 아님).
- **검증**: `typecheck` 통과, `npm test` 9/9, `test:business-browser`·`test:reviewer-browser`·`test:admin-browser`·`test:analytics-browser` 각 1/1. 공개 6쪽 320px 넘침 0.
- **결정**: 사업자 사이드바는 기존 테스트가 요구하는 sticky를 유지하고 열 배경만 고정 의사 요소로 칠했다. 캘린더 날짜 칸은 320px에서 7열 때문에 폭 38px(WCAG 2.2 최소 24px은 충족) — DESIGN.md 40px 기준의 예외로 기록.

## 08-C 홈 · 브랜드 히어로 · CMS 배너 (완료)

- **대상**: 홈(`/`) 공개·로컬 빌드, 히어로, 보물지도 섬 링크, 운영 배너.
- **발견→해결**
  - P1-3 로컬 홈이 데모 체험단·데모 숫자를 보여 줌 → 로컬 빌드는 `GET /campaigns?state=open&sort=deadline` 결과만 쓴다. 섬 배지의 "모집 중 N"도 같은 응답에서 센다. 요청 실패 때는 오류 상태와 다시 시도 버튼을 보이고 데모로 바꾸지 않는다.
  - 운영자가 게시한 CMS 배너(`/content?kind=banner`)를 히어로 바로 아래에 표시(로컬 빌드, 지연 로드).
  - 섬 → 서버 카테고리 매핑(`app/phase02/islands.ts`). 섬 하나가 여러 서버 카테고리를 묶어서(맛있는 마을 = restaurant·cafe·food) 목록 API가 쉼표 목록을 받도록 넓혔다. 서버 카테고리가 없는 "홈데코 정원"은 숫자를 보이지 않고 전체 목록으로 연결한다(0으로 꾸미지 않음).
  - 공용 서버 캠페인 카드 `ServerCampaignCard` — 사진이 없으면 섬 색 바탕 + 스티커 + "사진 준비 중".
  - 히어로 h1을 슬로건 "경험을 모으는 가장 즐거운 모험"으로. 로컬 빌드에서는 데모 인기 체험단 목록을 감춤.
  - 섹션 eyebrow 제거(DESIGN.md: eyebrow는 페이지 h1 위에만). 한 화면 안 두 번째 `.btn-primary`("내 주변 체험단 찾기")를 보조 버튼으로. 장식 화살표 `aria-hidden`.
  - 로컬 홈의 데모 스탬프 요약·리워드 카드 → 마이페이지·리워드샵 안내 문구(공개 리워드 API 없음).
- **백엔드 변경 (최소)**
  - 문제: 섬 하나 = 서버 카테고리 여러 개라 목록 필터 하나로 표현할 수 없음.
  - 변경: `GET /api/v1/campaigns`의 `category`가 쉼표 목록을 받음(`server/campaigns.mjs`). 응답 형식 같음.
  - 호환: 값 하나는 그대로 동작. 공백·빈 키 무시, 모르는 키는 결과 없음. 권한 변화 없음(공개 목록).
  - 테스트: `tests/phase08.test.mjs`(`npm run test:phase08`) — 변경 전 코드에서 실패, 변경 후 통과 확인.
- **함께 고친 것**: 리뷰어 찜 버튼이 찜 목록을 받기 전 "찜하기"로 잠깐 보이던 문제(이미 찜한 항목을 잘못 표시, `test:reviewer-browser` 간헐 실패 원인). 목록을 받은 뒤에만 버튼을 그린다. 테스트는 버튼이 나타날 때까지 기다리도록 대기만 추가(단언 그대로).
- **바뀐 파일**: `app/pages/Home.tsx`, `app/components/HomeHero.tsx`, `app/art/TreasureMap.tsx`, `app/phase02/{islands.ts,CampaignCard.tsx,Operations.tsx}`, `app/reviewer/{Discovery,Workspace}.tsx`, `app/styles/{home,system}.css`, `server/campaigns.mjs`, `tests/{phase08,reviewer-browser}.test.mjs`, `docs/API_SPEC.md`.
- **검증**: `typecheck`, `npm test` 9/9, `test:phase02` 1/1, `test:phase03` 1/1, `test:phase04` 2/2, `test:phase08` 1/1, 브라우저 4종 각 1/1(리뷰어 4회 연속 통과). 감사 서버(실제 API로 모집 중 3건·배너 1건 생성)에서 390·1440 캡처 확인, 넘침 0.

## 08-D 탐색 · 카드 · 지도 · 상세 · 신청 (완료)

- **대상**: 로컬 빌드 `/experiences`(목록·지도·필터), `/experiences/:id`(상세·신청), `/explore`(보물지도).
- **발견→해결**
  - 목록이 이미지 없는 텍스트 패널이라 공개 사이트와 다른 제품처럼 보임 → 08-C의 `ServerCampaignCard`(엽서 카드)로 통일. 찜 버튼은 카드 하단 동작 칸.
  - 필터 12개가 항상 펼쳐짐(모바일 2화면) → 검색·카테고리·체험 방식·정렬만 보이고 나머지 8개는 "상세 필터"에 접음. 상세 값이 하나라도 있으면 펼친 채로 열고 적용 개수를 표시.
  - 어떤 필터가 걸려 있는지 보이지 않음 → "적용한 필터" 칩(하나씩 지우기, 모두 지우기). 섬 링크의 쉼표 카테고리는 "맛있는 마을"처럼 섬 이름으로 표시하고 카테고리 선택에도 같은 항목을 넣음.
  - 빠른 필터의 현재 항목 표시 없음 → `aria-current`. 모바일은 한 줄 가로 스크롤.
  - 목록/지도 전환 버튼 두 개 → `ui-tabs` 탭(현재 보기 표시). 결과 수를 숫자로 강조.
  - 빈 결과 → `StateView`(전체 보기·모집 예정 보기).
  - 상세: 사진이 없으면 아무것도 없던 머리 → 섬 색 사진 자리. 모집 상태별 안내(모집 중 마감 시각, 모집 예정 시작 시각, 마감·진행 중은 신청 불가 이유와 모집 중 목록 링크, 이미 신청한 경우 진행 상태). 비어 있는 "신청 전 확인"·배송 옵션·제외 요일·갤러리 칸 숨김. 외부 링크 "(새 창)" 안내.
  - 모바일 하단 "체험단 신청하기" 바로가기와 폼의 "신청 제출"이 동시에 보이던 문제 → 폼이 화면에 들어오면 바로가기를 숨김(한 화면 한 개의 주 버튼). 바로가기는 폼 첫 입력으로 초점을 옮기고 동작 줄이기 설정을 따른다.
  - 신청 폼 입력 폭이 제각각 → 600px 안에서 같은 폭.
  - `/explore`가 로컬 빌드에서도 데모 체험단·데모 개수·데모 리워드를 보여 줌 → 서버 `/campaigns`로 섬별 개수·목록. 서버 카테고리가 없는 섬은 개수 없이 안내. 보물상자 창은 데모 상품 대신 리워드샵 안내(공개 리워드 API 없음).
  - `.p2 h2` 20px(스케일 밖) → 21px 토큰.
- **기존 기능**: 필터 이름·URL 파라미터·신청 API·찜 API 그대로. 테스트가 쓰는 선택자(`.p2-filters button.btn-primary`, `input[name=q]`, `.p2-map`, `.p2-detail .rv-save button`) 유지.
- **바뀐 파일**: `app/phase02/{Browse.tsx,CampaignCard.tsx,operations.css}`, `app/pages/Explore.tsx`.
- **검증**: `typecheck`, 두 빌드, `npm test` 9/9, `test:phase02`·`phase03`·`phase08` 1/1, `phase04` 2/2, 브라우저 4종 1/1(리뷰어 2회). 감사 서버에서 목록·필터·빈 결과·모집 중/마감 상세·보물지도를 390·1440으로 캡처: 가로 넘침 0, 콘솔 오류 0, 보이는 주 버튼 1개.

## 08-E 리뷰어 마이페이지 · 스탬프 · 리워드샵 · 통계 (완료)

- **대상**: 로컬 빌드 `/my`, `/my/stamps`, `/my/stats`, `/rewards`, `/my/redemptions`.
- **발견→해결**
  - 개요의 "지금 할 일이 없어요" 바로 아래 읽지 않은 알림이 나열돼 말이 어긋남 → "지금 할 일"(체험·리뷰 단계 행 + 상태 배지)과 "새 알림"을 나란히 분리. 각각 빈 상태 문구가 따로 있다.
  - 요약이 링크 칩 다섯 개 → `Stat` 타일 4개(스탬프=포도색, 스티커=복숭아색, 완료 체험, 진행 중인 할 일), 각 타일은 해당 화면 링크.
  - 스탬프 화면이 제목+목록뿐 → 잔액·누적 적립·누적 사용 타일, 스탬프 사용 원칙(현금 전환·양도 불가) 안내, 빈 원장 문구.
  - 통계 숫자 나열(`dl`) → 지표 타일. 월별·카테고리별·채널별·방식별 건수는 막대(숫자 텍스트 함께). 업적 진행은 진행 막대, 획득 업적은 초록 배경.
  - 리워드샵 목록 → 카드 그리드(이름·설명·필요 스탬프·재고·한도·교환 버튼 또는 교환할 수 없는 이유). 교환 일시 중지 안내. 빈 상태·교환 내역 빈 상태를 `StateView`로.
  - 추천 이유 태그가 현재 탭처럼 짙은 칩 → 옅은 중립 태그(28px, 누를 수 없는 표시).
  - 패널 안 빈 상태가 테두리 상자를 한 번 더 그림 → 패널 안에서는 테두리 없이(중첩 카드 금지).
- **스탬프 적립 연출 (`app/reviewer/StampGrant.tsx`)**
  - 서버가 쓴 `리뷰 미션 승인` 원장 행만 대상. 브라우저에 계정별로 마지막으로 본 원장 시각을 저장하고, 그 뒤에 생긴 승인 적립이 있을 때만 한 번 보인다. 처음 방문한 브라우저에서는 기존 기록을 모두 본 것으로 처리(과거 내역을 축하하지 않음).
  - 보이는 순간 표시를 갱신하므로 새로고침·다른 화면 이동 때 다시 나오지 않는다. "닫기"·Esc로 건너뛴다. 동작 줄이기 설정이면 도장 이동 없이 최종 상태만 보인다. 기존 데모 스탬프 화면의 도장 연출(`approval`, `ap-*`)을 그대로 재사용(새 캐릭터·새 모션 없음).
  - 확인: 감사 서버에서 표시 없음(첫 방문) → 과거 표시로 되돌린 뒤 1회 표시 → Esc로 닫힘 → 새로고침 후 0회. 동작 줄이기에서도 같은 결과.
  - 한계: 표시는 브라우저 저장소에 있어 다른 기기에서는 한 번 더 보일 수 있다. 적립 자체와는 무관하다.
- **바뀐 파일**: `app/reviewer/{Workspace,Rewards,StampGrant}.tsx`, `app/reviewer/reviewer.css`, `app/phase02/Operations.tsx`(계정 id 전달), `app/styles/system.css`.
- **검증**: `typecheck`, 두 빌드, `npm test` 9/9, `test:phase04` 2/2, 브라우저 4종 1/1. 390·1440 캡처 5쪽: 넘침 0, 콘솔 오류 0.

## 08-F 사업자 대시보드 · 캠페인 상세 · 등록 마법사 · 상품·비용 (완료)

- **대상**: `/business`, `/business/campaigns/:id`, `/business/campaigns/new`, `/business/services`.
- **발견→해결**
  - 대시보드 숫자 9개가 같은 무게의 표 → 캠페인 현황 타일 4개(전체·모집 중·진행 중·완료율)와 "리뷰어 진행 흐름"(유효 신청자 › 선정 › 체험 완료 › 리뷰 제출 › 승인 리뷰, 건수만). 새 비율은 만들지 않고(KPI 정의는 `kpi.mjs` 하나) 비율은 성과 분석 화면으로 연결.
  - "처리할 업무"·"다음 일정"이 링크 나열 → 행(캠페인명·상태 / 업무 배지, 날짜)으로. 마감 임박·보완 요청은 주의 색, 나머지는 정보 색(글자와 함께).
  - 캠페인이 없을 때 → `StateView`(브랜드 등록·첫 캠페인 만들기).
  - 캠페인 상세 일정이 표 → 지난 단계를 표시하는 세로 타임라인. 지난 단계는 브라우저 시계가 아니라 서버의 캠페인 상태로 판단. 스크린 리더에는 "지난 단계"로 읽힘.
  - 운영 기록이 사유만 나열 → 동작 이름(캠페인 상태 변경·선정 처리 등) + 사유 + 시각. 동작 이름표는 대시보드 최근 활동과 공유(`auditLabels`). 처리자 id는 보이지 않음.
  - **회귀 수정**: 08-B에서 쓴 `.biz-shell button:not(.btn):not(.biz-menu-toggle)` 규칙이 `.biz-primary` 버튼보다 우선해, 마법사 "다음 단계"·"저장하고 검토 요청"이 보조 버튼처럼 보였음 → 선택자 우선순위 수정.
  - 상품·비용 화면에 주 버튼 2개(계산·상담) → 상담 접수는 보조 버튼(`ActionForm secondary`). 견적 결과는 상태 배지·"계약 금액 아님" 안내·총액 강조, 데스크톱에서 스크롤해도 보이도록 고정. 입력 전 안내 문구 구체화. 상담 접수 완료 문구에 회신 경로 안내.
- **기존 기능**: API·권한·마법사 단계·테스트 선택자(`.biz-actions button.biz-primary`, `.biz-service-grid form button`, `.biz-values`) 그대로.
- **바뀐 파일**: `app/business/{Portal,Work,Services,model}.tsx`, `app/business/business.css`, `app/phase02/forms.tsx`(`secondary` 옵션).
- **검증**: `typecheck`, 두 빌드, `npm test` 9/9, `test:phase03` 1/1, 브라우저 4종 1/1. 390·1440 캡처(대시보드·상세·마법사·상품): 넘침 0, 콘솔 오류 0, 보이는 주 버튼 1개 이하.

## 08-G 관리자 콘솔 · 감사 로그 · 분석 · PDF (완료)

- **대상**: `/admin`(대시보드), `/admin/audit`, `/admin/campaigns`(운영 이력), `/admin/analytics`, PDF 보고서 템플릿.
- **발견→해결**
  - 최근 운영 기록·감사 로그·캠페인 운영 이력에 `cms.publish`, `campaign.state` 같은 코드가 그대로 보임 → `app/admin/auditLabels.ts`에 서버가 쓰는 작업 코드 전체(동적 코드 `reward.<상태>`, `cms.<동작>`, `dispute.<유형>`, `admin.role.<grant|revoke>` 포함)의 한국어 이름. 감사 로그 표에는 이름 아래 원래 코드를 작게 함께 보여 필터·CSV와 대조할 수 있게 했다. 모르는 코드는 추측하지 않고 코드 그대로.
  - 대시보드 패널 제목 링크 높이 23px → 40px 터치 영역(글자 크기·배치 그대로).
  - 관리자 배지 색이 예전 값(`--mint-l`+`--ok` 테두리, 정보 배지 하늘색) → 상태 토큰 세트(ok·warn·bad·info, 글자색 포함). 대시보드 숫자는 Fredoka.
  - 분석 센터: 07에서 만든 막대 차트·"표로 보기"·지표 버전·분모 0 처리 확인. 색은 포도색 단일 계열, 축 문구는 텍스트 색. 이번 단계에서 바꾼 것 없음.
  - PDF 템플릿(`server/reports/template.mjs`): 토큰 색과 12~21px 크기 범위를 이미 따름 → 변경 없음.
- **확인한 오탐**: 캠페인 운영 화면의 "주 버튼 2개"는 둘 다 닫힌 `<details>` 안이라 동시에 보이지 않음. 요일·채널 체크박스는 40px 라벨이 실제 누르는 영역.
- **기존 기능**: API·권한·감사 데이터 그대로(표시만 변경). 감사 로그는 읽기만 한다.
- **바뀐 파일**: `app/admin/{auditLabels.ts,Dashboard.tsx,Security.tsx,admin.css}`, `app/phase02/Manage.tsx`.
- **검증**: `typecheck`, 두 빌드, `npm test` 9/9, `test:phase02` 1/1, `test:phase06` 8/8, `test:phase07` 11/11, `test:admin-browser`·`test:analytics-browser` 1/1. 390·1440 캡처 넘침 0, 콘솔 오류 0.

## 08-H 모바일 · 모션 · 접근성 · 상태 · 성능 (완료)

- **성능**: 수정 후 측정(390 모바일, CPU 4배, 3회 중앙값). 전송량 2.6~2.9MB → 1.0~1.4MB. 공개 상세·로컬 홈 CLS 0.21 → 0.
- **발견→해결**
  - 로컬 `/experiences` CLS 0.102: 운영 배너가 필터 위에 늦게 끼어들어 156px 밀어냄 → 배너를 결과와 함께, 두 요청이 끝난 뒤 표시. CLS 0.
  - 입력칸 테두리 대비 1.63:1(WCAG 1.4.11 미달) → `--field-line`(3.1~3.3:1). 공용 `.input` 배경 `#fff` → `--ivory`(DESIGN.md).
  - axe `scrollable-region-focusable` 3건(넘치는 표) → `ScrollArea`: 넘칠 때만 `tabindex=0`·`role=region`·이름. 최종 54회 0건.
  - 운영 리워드·감사 320px에서 필터 입력칸 때문에 15px 넘침 → 필터 라벨·입력 `max-width:100%`.
  - 활동 통계 비교 글자 11.7px(P2-13) → 12px. "계산 기준"·"표로 보기"·"등급 기준" 열기 버튼 24px → 40px(분석은 배치 그대로 음수 여백).
  - 패널 안 지표 타일·추세 차트·제안 카드의 테두리(P2-10) → 테두리 없이 크림 바탕. 리뷰어 통계 패널 사이 이중 여백 제거.
  - 로컬 빌드에 남아 있던 옛 `/styleguide` 셸(2MB 글꼴 preload) 삭제. 현재 빌드는 이 셸을 만들지 않는다.
- **모션**: 보상 연출 1회·Esc·새로고침 0회를 `test:phase08-browser`로 확인. 동작 줄이기에서 등장 애니메이션 때문에 비는 구역 없음(감사 캡처).
- **키보드**: 5개 영역에서 첫 Tab은 건너뛰기 링크, 포커스 링 없는 요소 0(SVG 섬은 점선 표시).
- **바뀐 파일**: `app/admin/{Published.tsx,Analytics.tsx,Rewards.tsx,Security.tsx,admin.css}`, `app/phase02/{Operations.tsx,operations.css}`, `app/components/system.tsx`, `app/styles/base.css`, `app/analytics/{charts.tsx,analytics.css}`, `app/business/{Analytics.tsx,business.css}`, `app/reviewer/reviewer.css`.
- **문서**: `UI_COMPONENTS`, `MOTION_GUIDELINES`, `RESPONSIVE_GUIDELINES`, `ACCESSIBILITY_GUIDELINES`, `PHASE_08_ASSET_REQUESTS`.

## 08-I 여정 QA · 반응형 QA · 변경 전후 비교 (완료)

- **반응형**: 46쪽 × 7폭(320/390/430/768/1024/1440/1920) 재측정 322회. 넘침 행 8 → 2 → 수정 후 0, h1 오류 7 → 0, 이름·라벨·alt 누락 0.
- **변경 전후**: `docs/phase08/screens/after/` 34장(before와 같은 화면·폭·자르기).
- **여정**: `docs/USER_JOURNEY_MAP.md`. 방문자·리뷰어·사업자·운영자 단계별 화면과 확인 테스트.
- **전체 테스트**(최종 빌드): typecheck, `npm test` 9/9, phase02 1/1, phase03 1/1, phase04 2/2, phase06 8/8, phase07 11/11, phase07-perf 1/1, phase08 1/1, 브라우저 5종 각 1/1.
- **보고**: `docs/PHASE_08_REPORT.md`.
