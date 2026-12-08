# 콘텐츠 관리 (CMS)

공지, FAQ, 배너, 정책 문서를 코드 배포 없이 관리합니다. 로컬 개발 서버 전용이며 공개 데모 사이트의 정적 문구는 바꾸지 않습니다.

## 데이터

- `cms_entries`: 종류(`notice`·`faq`·`banner`·`policy`), 주소(`slug`, 고유), 대상(`all`·`reviewer`·`business`), 제목, 본문 블록, 링크, 정렬, 게시 종료 시각, 상태(`draft`·`published`·`archived`), 게시 스냅샷, 게시 버전, 버전
- `cms_entry_versions`: 저장할 때마다 그 시점 내용을 기록(수정·삭제 불가)

## 본문 규칙

- 본문은 `paragraph`·`heading`·`list` 블록 배열입니다. HTML 태그, `javascript:`, `data:text/html`이 들어가면 422로 거절합니다. 화면은 React 텍스트로 그리므로 저장된 내용이 실행되지 않습니다.
- 링크는 HTTPS 주소나 `/`로 시작하는 사이트 안 경로만 허용합니다(`//`, 사용자 정보가 든 주소 거부).
- 제목 120자, 문단 3,000자, 목록 30개·항목 500자까지입니다.

## 작성과 게시

| 동작 | 권한 | 결과 |
| --- | --- | --- |
| 작성·수정 | `cms.edit` | 초안만 바뀝니다. 게시 중인 글은 다시 게시할 때까지 이전 스냅샷이 계속 보입니다 |
| 게시 | `cms.publish` | 현재 내용을 스냅샷으로 고정 |
| 게시 중지 | `cms.publish` | 초안으로 되돌림 |
| 보관 | `cms.publish` | 더 이상 수정·게시 불가 |

모든 변경은 버전 확인(409)과 감사 로그(`cms.*`)를 거칩니다.

## 공개 조회

`GET /content?kind=notice|faq|banner|policy&audience=all|reviewer|business` (로그인 불필요). 게시 스냅샷 중 게시 종료 시각 전인 것만 50개까지 돌려줍니다. 로컬 체험단 목록(`/experiences`)에 게시된 배너가 표시됩니다.

## 운영 설정

같은 모듈이 운영 설정도 관리합니다. 허용된 키만 존재하고, 타입과 범위를 검사합니다.

| 키 | 타입·범위 | 쓰는 곳 |
| --- | --- | --- |
| `inbox.stale_hours` | 정수 1~720 (기본 48) | 작업함 오래 대기, 자동화 분쟁·일정 규칙 |
| `support.reply_target_hours` | 정수 1~720 (기본 24) | 문의 오래 대기, 자동화 문의 규칙 |
| `reward.redemption_enabled` | 참·거짓 (기본 참) | 리뷰어 교환 허용 |
| `reward.low_stock_threshold` | 정수 0~1000 (기본 3) | 재고 부족 표시 |

변경은 `settings.manage`, 사유, 현재 버전이 필요하고 `platform_setting_versions`에 남습니다.

## API

- `GET /admin/console/content?kind=&status=`, `GET /admin/console/content/:id`
- `POST /admin/console/content`, `PATCH /admin/console/content/:id`
- `POST /admin/console/content/:id/publish|unpublish|archive` `{version, reason}`
- `GET /admin/console/settings`, `GET /admin/console/settings/:key/history`, `PATCH /admin/console/settings/:key` `{value, version, reason}`
