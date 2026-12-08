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
