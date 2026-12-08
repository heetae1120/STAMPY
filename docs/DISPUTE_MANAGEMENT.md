# 분쟁 관리

분쟁은 사실관계 확인이 필요한 다툼(노쇼, 배송, 콘텐츠, 행동, 리워드, 기타)을 기록하고 조사하는 절차입니다. 분쟁 기록은 판단을 돕는 근거일 뿐, 다른 기록을 자동으로 바꾸지 않습니다.

## 상태

```
open(접수) → investigating(조사 중) → resolved(해결) | dismissed(기각)
open → resolved | dismissed
```

- 종결(`resolved`·`dismissed`)에는 `dispute.resolve` 권한과 10자 이상 결과 기록이 필요합니다. 조사·메모·담당자 지정은 `dispute.manage`로 할 수 있습니다.
- 종결된 분쟁은 다시 열거나 고칠 수 없습니다. 새 사실이 나오면 새 분쟁으로 접수합니다.
- 담당자는 `dispute.manage` 권한을 가진 관리자만 지정할 수 있습니다.

## 기록

- `disputes`: 종류, 요약, 연결 대상(신청·리뷰어 문의·사업자 문의, 해당 캠페인), 상태, 담당자, 결과, 버전, 멱등 키
- `dispute_events`: 접수·메모·상태·담당자 변경 이력(수정·삭제 불가)
- 접수는 멱등 키로 한 번만 처리하고, 변경은 버전을 확인합니다. 모든 변경은 감사 로그 `dispute.*`에 남습니다.

## 하지 않는 일

분쟁을 종결해도 리뷰어 제재, 신청 제한, 스탬프 회수, 리뷰 결정 변경, 교환 취소가 일어나지 않습니다. 그런 조치가 필요하면 담당 권한자가 각 화면에서 따로, 사유를 남겨 처리합니다. 신고나 분쟁 접수만으로 자동 제재하지 않습니다. 자동화는 조사 기록이 없는 분쟁에 표시만 붙입니다.

## API

- `GET /admin/console/disputes?state=active|closed|all`, `GET /admin/console/disputes/:id`
- `POST /admin/console/disputes` `{kind, summary, applicationId?, reviewerCaseId?, inquiryId?, idempotencyKey}`
- `POST /admin/console/disputes/:id/events` `{type: note|state|assign, message, state?, assigneeId?, version}`
