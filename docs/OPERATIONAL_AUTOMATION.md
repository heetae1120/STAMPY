# 운영 자동화

자동화는 사람이 놓치기 쉬운 일을 작업함에 표시하고, 필요한 알림을 한 번만 보냅니다. 결정은 하지 않습니다.

## 할 수 있는 일과 하지 않는 일

| 합니다 | 하지 않습니다 |
| --- | --- |
| 작업함 항목에 자동 표시를 붙이고 그때 우선순위를 높음으로 올림 | 리뷰 승인·반려, 캠페인 승인·종료 |
| 마감이 지난 리뷰어에게 중복 없는 알림 한 번 | 리뷰어 제재·신청 제한 |
| 실행 기록 남기기 | 분쟁 종결, 부정 확정 |
| | 스탬프 지급·회수, 재고 조정, 교환 처리 |
| | 외부 URL 호출, 이메일·SMS 발송 |

같은 표시는 다시 쓰지 않습니다. 담당자가 우선순위를 보통으로 내리면 자동화가 다시 올리지 않습니다.

## 규칙

| ID | 이름 | 조건 | 동작 |
| --- | --- | --- | --- |
| `review-overdue-reminder` | 리뷰 마감 경과 알림 | 작업함 `overdue_review` 항목 | 리뷰어 알림 `review_overdue` 1회(`overdue-reminder:<신청 ID>`), 표시 "마감 경과 알림 보냄" |
| `stale-support-flag` | 답변 목표 시간 경과 표시 | 오래 대기한 리뷰어·사업자 문의 | 표시 "답변 목표 시간 경과" |
| `schedule-request-flag` | 일정 변경 요청 지연 표시 | 오래 대기한 방문 일정 변경 요청 | 표시 "일정 변경 요청 지연" |
| `dispute-idle-flag` | 분쟁 조사 지연 표시 | 진행 중 분쟁 중 마지막 기록이 `inbox.stale_hours`보다 오래됨 | 표시 "조사 기록 없음" |

규칙 정의는 `server/automation.mjs`의 코드이고, DB(`automation_rules`)에는 켜기·끄기와 버전만 저장합니다. 규칙 내용을 화면에서 바꾸거나 새 규칙을 입력하는 기능은 없습니다.

## 실행

- 개발 서버(`server/start.mjs`)가 10분마다 실행합니다. 이전 실행이 끝나지 않았으면 건너뜁니다.
- `automation.run` 권한자는 콘솔에서 지금 한 번 실행할 수 있습니다.
- 실행마다 `automation_runs`에 규칙별 확인·표시·알림 건수를 남깁니다(수정·삭제 불가). 표시나 알림이 있었던 실행만 감사 로그 `automation.run`에 남깁니다.
- 규칙 켜기·끄기는 `automation.manage`, 사유, 현재 버전이 필요하고 감사 로그 `automation.rule`에 남습니다.

## API

- `GET /admin/console/automation` (`automation.read`): 규칙, 최근 실행 20건, 제한 안내
- `POST /admin/console/automation/run` (`automation.run`)
- `PATCH /admin/console/automation/:id` (`automation.manage`) `{enabled, version, reason}`

## 검증

`tests/phase06.test.mjs`의 06-F 테스트는 실행 전후로 캠페인, 신청, 체험, 리뷰, 분쟁, 문의, 스탬프 원장, 리워드 재고·교환, 리뷰어 제한 상태를 비교해 바뀌지 않았음을 확인합니다. 두 번째 실행에서 새 표시·알림이 0건인지, 꺼진 규칙이 실행되지 않는지도 확인합니다.
