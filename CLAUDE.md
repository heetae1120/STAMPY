# STAMPY

UI를 만들거나 고치기 전에 반드시 DESIGN.md를 읽고, 규칙과 다르게 해야 하면 먼저 물어볼 것.

## 관리자 콘솔 (Phase 06)

- 관리자 기능은 서버에서 권한을 검사할 것. 새 `/admin/console/*` 라우트는 `admin(method, pattern, permission, fn)`으로 등록하고, 기존 `/admin`·`/manage`·`/business` 경로를 추가하면 `server/admin-permissions.mjs` 매핑에도 넣을 것(없으면 403).
- 적용된 마이그레이션은 고치지 말고 새 파일을 추가할 것. 원장·감사 로그 등 append-only 테이블을 수정·삭제하는 코드를 만들지 말 것.
- 자동화는 표시와 중복 없는 알림만 할 것. 승인·반려·제재·분쟁 종결·스탬프 회수·재고 조정·캠페인 종료를 자동으로 하지 말 것.
- 콘솔 CSS 접두어는 `ac-`. 검증: `npm run test:phase06`, `npm run test:admin-browser`.

## 분석·리포트 (Phase 07)

- 지표는 `server/analytics/kpi.mjs`의 정의 하나로만 계산할 것. 공식을 바꾸면 `METRIC_VERSION`을 올리고 `docs/KPI_DEFINITIONS.md`를 고칠 것. 분모 0은 null(계산 불가).
- 서버 기록만 집계하고 데모 데이터와 섞지 말 것. 요청 실패 시 데모 숫자로 대체하지 말 것. 수집하지 않는 값(방문자, SNS 조회, 매출·ROAS·ROI)을 만들지 말 것. 리뷰의 긍정·부정·평점을 성과 기준으로 쓰지 말 것.
- 사업자 응답·보고서에 리뷰어 식별 정보, 운영 메모, 내부 단가, 다른 조직 데이터를 넣지 말 것. 다른 조직 id는 404. 내부 비용은 `cost.read`/`cost.manage`.
- 내보내기·다운로드는 `server/analytics/exports.mjs`(CSV 수식 차단·BOM)와 기록·한도·감사를 거칠 것. 보고서는 스냅샷이며 공개 링크를 만들지 말 것. 인쇄용 HTML만으로 PDF 완료라고 하지 말 것.
- 분석 CSS 접두어는 `an-`. 검증: `npm run test:phase07`, `npm run test:phase07-perf`, `npm run test:analytics-browser`.
