# Phase 08 이미지 요청서

**상태: 요청만 작성. 생성하지 않았다.** 유료 이미지 서비스는 Phase 08 범위 밖이다. 아래 프롬프트는 Higgsfield 같은 이미지 생성 도구에 그대로 넣을 수 있게 썼다. 생성 여부와 도구 선택은 사람이 정한다.

## 공통 규칙 (모든 요청에 적용)

- **마스코트는 다시 그리지 않는다.** 빨간 도장 캐릭터는 `app/art/Mascot.tsx`의 SVG가 원본이다. 마스코트가 필요하면 생성 이미지에 넣지 말고, 생성 이미지 위에 SVG를 얹는다.
- 새 캐릭터, 사람 얼굴, 실제 브랜드 로고, 실제 매장 간판, 글자를 넣지 않는다. 글자는 HTML로 얹는다.
- 팔레트(hex): cream `#FFF8EB`, ivory `#FFFCF5`, grape `#7652BA`, lavender `#BCA7F5`, peach `#FFAE98`, butter `#FFE39A`, mint `#B7DFC4`, sky `#B7DBF3`, ink `#4A3A42`. 빨강 `#D94F4B`은 마스코트·도장 전용이라 배경에 쓰지 않는다.
- 금지 스타일: 그라데이션 하늘, 글래스모피즘, 네온, 3D 광택 렌더, 사진처럼 보이는 가짜 매장·가짜 제품.
- 체험단 사진 자리에 넣는 이미지는 "예시 일러스트"로 표시한다. 실제 체험 장소처럼 보이게 하지 않는다.
- 결과물은 `assets/` 아래에 원본 해상도로 저장하고, 웹용은 WebP와 AVIF로 변환한다. 장식이 아닌 이미지에는 alt 문구를 함께 정한다.

## 요청 목록

| # | 이름 | 쓰는 곳 | 크기 | 우선순위 |
| --- | --- | --- | --- | --- |
| A1 | 공유 미리보기 이미지 | `og:image`(현재 없음) | 1200×630 | 높음 |
| A2 | 섬별 대체 배경 6종 | `CampaignPhoto` 사진 없음 상태 | 1200×900 (4:3), 16:9 자르기 가능 | 중간 |
| A3 | 앱 아이콘 | 홈 화면 추가, `apple-touch-icon` | 180, 192, 512 | 중간 |
| A4 | 빈 상태 배경 종이 질감 | `StateView` 배경(선택) | 800×400, 이음매 없음 | 낮음 |

### A1. 공유 미리보기 이미지

```
Flat hand-drawn illustration of a cozy treasure map on cream paper (#FFF8EB),
six small islands in soft pastel colors (lavender #BCA7F5, peach #FFAE98,
butter #FFE39A, mint #B7DFC4, sky #B7DBF3), dotted trail connecting them,
a small closed treasure chest on the right island, thin ink outlines (#4A3A42),
risograph-like grain, generous empty space on the left third for a logo and a slogan,
no text, no characters, no people, no gradients, no glow, no 3D.
Aspect ratio 1200x630.
```

얹을 것: 왼쪽에 마스코트 SVG, "STAMPY" 로고, 슬로건 "경험을 모으는 가장 즐거운 모험." alt: "STAMPY 보물지도".

### A2. 섬별 대체 배경

섬마다 하나씩 만든다. 공통 프롬프트의 `{island}`과 `{color}`만 바꾼다.

```
Flat pastel illustration, top-down view of a small island themed "{island}",
simple shapes, thin ink outlines (#4A3A42), cream paper background (#FFF8EB),
main color {color}, lots of calm empty space in the center for an overlay label,
no text, no logos, no people, no faces, no real shop signs, no gradients, no 3D.
Aspect ratio 4:3, safe area for 16:9 crop.
```

| 섬 | `{island}` | `{color}` |
| --- | --- | --- |
| 뷰티의 섬 | skincare bottles and flowers | lavender #BCA7F5 |
| 맛있는 마을 | tiny cafe tables, bread and cups | peach #FFAE98 |
| 라이프스타일 숲 | trees, tote bags, notebooks | mint #B7DFC4 |
| 홈데코 정원 | potted plants, cushions, a small lamp | butter #FFE39A |
| 패션 거리 | hanging clothes, shoes, hat stand | pink #F7BBD0 |
| 테크 항구 | small boats, earbuds case, cables as ropes | sky #B7DBF3 |

화면에서는 지금처럼 "사진 준비 중" 글자와 스티커를 얹는다. alt: "{섬 이름} 예시 일러스트".

### A3. 앱 아이콘

생성하지 않고 기존 SVG로 만든다. 마스코트를 다시 그리면 안 되기 때문이다. `app/art/favicon.svg`를 cream 배경 위 가운데에 놓고, 사방 12% 여백을 두어 180·192·512 PNG로 내보낸다. 생성 도구는 쓰지 않는다.

### A4. 종이 질감 (선택)

```
Seamless tileable texture of warm cream paper (#FFF8EB) with very subtle fibers
and faint risograph grain, extremely low contrast, no stains, no text, no pattern
repetition visible, flat lighting. 800x400 tile.
```

대비가 낮아야 한다. 이 질감 위의 글자 대비가 4.5:1 아래로 내려가면 쓰지 않는다.

## 받은 뒤 확인할 것

1. 공통 규칙 위반이 없는지 본다(마스코트, 사람, 글자, 그라데이션).
2. 파일 크기를 줄인다: A1은 200KB 이하, A2는 장당 120KB 이하(WebP).
3. `CampaignPhoto` 교체는 사진이 없는 경우에만 한다. 사업자가 올린 사진이 있으면 그 사진이 우선이다.
4. 성능을 다시 측정한다(LCP 회귀 없음).
