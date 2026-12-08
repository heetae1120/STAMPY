# 감사 로그

## 기록

`audit_events(id, actor_id, campaign_id, action, target, reason, changes, created_at)`. Phase 02부터 상태 변경을 기록했고, Phase 06에서 관리자 작업을 모두 추가했습니다.

- DB 트리거 `stampy_append_only()`가 UPDATE·DELETE·TRUNCATE를 막습니다(ERRCODE P0001). 화면과 API에도 수정·삭제 기능이 없습니다.
- 처리자가 없는 시스템 작업(모집 일정 자동 반영, 정기 자동화)은 `actor_id`가 비어 있습니다.
- `changes`에는 바뀐 값의 요약만 넣습니다. 토큰, 세션, 연락처 같은 개인정보는 넣지 않습니다.

## Phase 06 작업 이름

| 앞부분 | 예 |
| --- | --- |
| `inbox.` | `inbox.update` |
| `stamp.` | `stamp.adjust` |
| `reward.` | `reward.item.create`, `reward.item.update`, `reward.stock`, `reward.redeem`, `reward.fulfilled`, `reward.rejected`, `reward.cancelled` |
| `support.` | `support.note` |
| `dispute.` | `dispute.open`, `dispute.note`, `dispute.state`, `dispute.assign` |
| `cms.` | `cms.create`, `cms.update`, `cms.publish`, `cms.unpublish`, `cms.archive` |
| `settings.` | `settings.update` |
| `admin.role.` | `admin.role.grant`, `admin.role.revoke` |
| `audit.` | `audit.export` |
| `automation.` | `automation.run`(표시나 알림이 있었던 실행만), `automation.rule` |

## 조회

`GET /admin/console/audit` (`audit.read`)

- 필터: `actor`, `action`(앞부분 일치, `%`·`_`는 문자 그대로), `target`, `from`, `to`
- 100건씩, `before=<created_at>|<id>` 커서로 다음 페이지

## CSV 내보내기

`GET /admin/console/audit/export?from=...` (`audit.export`)

- 시작일 필수, 최대 5,000건
- 칸이 `=`, `+`, `-`, `@`, 탭·줄바꿈 등 제어문자로 시작하면 앞에 `'`를 붙여 스프레드시트 수식 실행을 막습니다(`csvCell`)
- 내보내기도 `audit.export`로 기록합니다(건수와 조건)
