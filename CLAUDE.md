# STAMPY

UI를 만들거나 고치기 전에 반드시 DESIGN.md를 읽고, 규칙과 다르게 해야 하면 먼저 물어볼 것.

## 관리자 콘솔 (Phase 06)

- 관리자 기능은 서버에서 권한을 검사할 것. 새 `/admin/console/*` 라우트는 `admin(method, pattern, permission, fn)`으로 등록하고, 기존 `/admin`·`/manage`·`/business` 경로를 추가하면 `server/admin-permissions.mjs` 매핑에도 넣을 것(없으면 403).
- 적용된 마이그레이션은 고치지 말고 새 파일을 추가할 것. 원장·감사 로그 등 append-only 테이블을 수정·삭제하는 코드를 만들지 말 것.
- 자동화는 표시와 중복 없는 알림만 할 것. 승인·반려·제재·분쟁 종결·스탬프 회수·재고 조정·캠페인 종료를 자동으로 하지 말 것.
- 콘솔 CSS 접두어는 `ac-`. 검증: `npm run test:phase06`, `npm run test:admin-browser`.
