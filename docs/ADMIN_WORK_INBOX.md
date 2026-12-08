# 운영 작업함

작업함은 "지금 사람이 처리해야 하는 일"을 기록 상태에서 계산해 한곳에 모읍니다. 별도 할 일 목록을 만들지 않으므로, 원래 화면에서 처리하면 작업함에서도 바로 사라집니다.

## 작업 종류

| 종류 | 원천 조건 | 필요한 권한 |
| --- | --- | --- |
| `campaign_review` 캠페인 검토 | `campaigns.state='pending'` | `campaign.manage` |
| `review_moderation` 리뷰 검수 | `reviews.status='submitted'` | `review.moderate` |
| `schedule_request` 방문 일정 변경 요청 | 진행 중 캠페인의 `operations.schedule_request` | `campaign.operate` |
| `experience_dispute` 체험 진행 분쟁 상태 | `operations.state='disputed'` | `campaign.operate` |
| `overdue_review` 리뷰 마감 경과 | 체험 완료, 마감 경과, 미제출 또는 보완 후 미제출, 활동 예외 없음 | `campaign.operate` |
| `venue_verification` 매장 검증 | `venues.verified=false` | `business.verify` |
| `reviewer_support` 리뷰어 문의 | 접수·확인 중 | `support.reply` |
| `business_inquiry` 사업자 문의 | 접수·확인 중·후속 | `support.reply` |
| `reward_redemption` 리워드 교환 | `reward_redemptions.status='requested'` | `reward.fulfill` |
| `dispute` 분쟁 | 접수·조사 중 | `dispute.manage` |

권한이 없는 종류는 목록, 개수, 배정 대상 어디에도 나오지 않습니다.

## 겹쳐 저장하는 정보

`admin_work_items(kind, target)`에 담당자, 상태(`open`·`in_progress`·`snoozed`), 우선순위, 보류 기한, 내부 메모, 자동 표시만 저장합니다.

- 배정·상태 변경에는 `inbox.assign`과 그 작업 종류의 권한이 모두 필요합니다.
- 담당자도 같은 권한을 가진 관리자만 지정할 수 있습니다.
- 지금 존재하는 작업에만 저장할 수 있습니다(임의 ID에 메모를 남길 수 없음).
- 보류는 지금부터 14일 이내까지만 가능하고, 기한이 지나면 다시 열린 작업으로 보입니다.
- 버전이 맞지 않으면 409로 거절합니다. 모든 변경은 감사 로그 `inbox.update`에 남습니다.

## 오래 대기

`since`부터 기준 시간이 지나면 오래 대기로 표시합니다. 문의는 `support.reply_target_hours`, 나머지는 `inbox.stale_hours` 설정을 씁니다(기본 24·48시간).

## 바로 처리

작업함에서 캠페인 검토(승인·보완 요청)와 리뷰 검수(승인·보완·반려)를 할 수 있습니다. 기존 `/manage/campaigns/:id/state`, `/admin/reviews/:id/decision` API를 그대로 부르므로, 스탬프·스티커 지급은 리뷰당 한 번만 일어납니다. 평점이나 긍정 표현은 검수 기준이 아닙니다.

## API

- `GET /admin/console/inbox?view=active|mine|unassigned|snoozed|all&kind=`
- `GET /admin/console/inbox/assignees?kind=`
- `PATCH /admin/console/inbox/:kind/:target` `{status, priority, note, assigneeId, snoozedUntil, version}`
