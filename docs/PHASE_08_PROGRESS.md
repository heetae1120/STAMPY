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
