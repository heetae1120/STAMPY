# UI 컴포넌트

Phase 08 공용 컴포넌트와 주요 기존 컴포넌트 목록. 코드: `app/components/system.tsx`(마크업) + `app/styles/system.css`(`ui-` 스타일). 미리보기: 로컬 빌드 `/STAMPY/styleguide`.

모든 컴포넌트는 표시만 한다. 숫자·문구는 호출하는 쪽이 실제 데이터로 넘긴다.

## 공용 (`ui-`)

| 컴포넌트 | 쓰는 곳 | 핵심 |
| --- | --- | --- |
| `Tabs({label, items, current})` | 영역 안 하위 메뉴 | `<nav aria-label>` + 링크, 현재 항목 `aria-current="page"`. 좁은 화면에서 한 줄 가로 스크롤. 항목 높이 40px |
| `PageHead({title, children, actions})` | 작업 화면 머리 | h1 하나 + 한 줄 설명 + 오른쪽 동작 |
| `Stat({label, value, note, kind, to})` / `Stats` | 요약 숫자 | 숫자는 Fredoka. `kind="stamp"`=포도색, `"sticker"`=복숭아색. `to`가 있으면 타일 전체가 링크. 패널 안에서는 테두리 없이 |
| `Progress({label, value, max, kind})` | 진행·분포 | 막대 + "값 / 최대" 글자를 항상 함께. `role="progressbar"` |
| `Panel({title, action, children})` | 화면 안 구역 | 제목 + 오른쪽 링크. 중첩 금지 |
| `Status({tone, children})` | 행 끝 상태 | 점 + 글자. 색만으로 뜻을 전하지 않음. tone: ok·info·warn·bad·grape·sticker·neutral |
| `Skeleton({rows, block, label})` | 로딩 | `role="status"`로 한 번 알림. 동작 줄이기에서 반짝임 멈춤 |
| `StateView({kind, title, children, actions, compact, level})` | 빈·오류·권한 없음 | 마스코트 포즈 + 제목 + 이유 + 다음 행동. 오류는 `role="alert"`, 데모 데이터로 대체하지 않음 |
| `.ui-rows` / `.ui-row-main` / `.ui-row-meta` | 할 일·일정·기록 목록 | 왼쪽 제목·보조 줄, 오른쪽 상태나 시각 |
| `.ui-steps` | 단계 표시 | 현재 단계 `aria-current`, 지난 단계 `.is-done` |
| `.ui-actionbar.is-sticky` | 모바일 하단 동작 | 하단 탭바 위에 고정 |
| `.ui-table` | 표 | 좁은 화면에서 가로 스크롤 감싸기 |

## 데이터 상태

`DataState({state, retry, rows})` (`app/business/model.tsx`): 로딩이면 `Skeleton`, 오류면 compact `StateView`(401·403은 "권한 없음"), 다시 시도 버튼은 `retry`를 부른다. 성공하면 children에 데이터를 넘긴다. 로컬 빌드의 모든 서버 화면이 이것을 쓴다.

## 체험단 카드

| 컴포넌트 | 데이터 | 비고 |
| --- | --- | --- |
| `ExperienceCard` (`components/Cards.tsx`) | 공개 데모 저장소 | 엽서 모양 `xcard` |
| `ServerCampaignCard({c, action, headingLevel})` (`phase02/CampaignCard.tsx`) | `GET /campaigns` | 같은 `xcard` 모양. 상태·방식·신청 상태 배지, 브랜드·지역, 제공, 모집 기간·채널·인원, 스탬프 수. `action` 칸에 찜 버튼 |
| `CampaignPhoto({c, alt, size})` | 같음 | 사진이 없으면 섬 색 + 스티커 + "사진 준비 중" (`role="img"`) |

카드 제목 링크는 `.stretched`로 카드 전체를 덮고, 하단 버튼·링크는 그 위(`z-index: 2`)에 있어 따로 누를 수 있다.

## 폼

- `ActionForm({button, run, onDone, secondary})` (`phase02/forms.tsx`): 제출 중 잠금, 오류 `role="alert"`, 결과 `role="status"`. 한 화면에 폼이 둘이면 두 번째는 `secondary`.
- `ConsoleForm` (`admin/ui.tsx`): 확인 대화상자, 멱등 키.
- 입력칸: 높이 44px, 글자 16px(모바일 확대 방지), 배경 `--ivory`, 포커스 시 grape 테두리 + 3px 포커스 링.
- 체크박스는 라벨 전체가 40px 누르는 영역.

## 탐색·필터 (로컬 `/experiences`)

- 빠른 필터: `.rv-tags` 링크, 현재 `aria-current`, 모바일 한 줄 스크롤.
- 기본 필터 4개 + `<details class="p2-more">` 상세 필터 8개. 상세 값이 있으면 열린 채로, 적용 개수 표시.
- 적용한 필터 칩 `.p2-chips`: 칩마다 지우기 링크(`aria-label="… 필터 지우기"`), 모두 지우기.
- 목록/지도 전환: `ui-tabs`.

## 브랜드 요소

| 컴포넌트 | 파일 | 비고 |
| --- | --- | --- |
| `Mascot({pose, size})` | `art/Mascot.tsx` | 빨간 도장 캐릭터. 포즈 8종 |
| `Island`, `TreasureMap` | `art/` | 섬 링크는 `islandHref()`로 공개/로컬 각각 올바른 목록 |
| `Sticker`, `StickerBook` | `art/Sticker.tsx`, `components/StickerBook.tsx` | 스티커 도감 |
| `StampImprint`, `StampTool`, `StampIcon` | `art/Deco.tsx`, `components/ui.tsx` | 스탬프 |
| `StampGrant({account, ledger, stickers, balance})` | `reviewer/StampGrant.tsx` | 승인 적립 연출. [모션](MOTION_GUIDELINES.md) 참고 |
| `PublishedBanners({audience})` | `admin/Published.tsx` | 운영자가 게시한 CMS 배너 |

## 영역 전용

- 리뷰어 `rv-`: `.rv-nav`(한 줄 탭), `.rv-dash`(할 일·알림 2열), `.rv-reward-grid`/`.rv-reward`(리워드 카드), `.rv-badge`(업적).
- 사업자 `biz-`: `.biz-primary`(화면당 하나), `.biz-funnel`(건수만), `.biz-timeline`(서버 상태로 지난 단계 표시), `.biz-estimate`.
- 관리자 `ac-`: `.ac-panel`, `.ac-rows`, `.ac-table`, `.ac-badge[data-tone]`, 감사 작업 이름 `auditLabel()`(`admin/auditLabels.ts`).
- 분석 `an-`: 막대 차트 + "표로 보기", 지표 버전 표시.
