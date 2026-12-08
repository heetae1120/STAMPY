# 고객지원 운영 기준

## 범위

리뷰어 문의(`reviewer_cases`)와 사업자 문의(`business_inquiries`)를 `/admin/support`에서 함께 봅니다. 실제 이메일·SMS·카카오 발송은 하지 않고, 답변은 서비스 안 내역과 내부 알림으로만 전달합니다.

## 처리 흐름

1. 작업함이나 고객지원 목록에서 열린 문의를 확인합니다. 답변 목표 시간(`support.reply_target_hours`, 기본 24시간)을 넘기면 오래 대기로 표시되고, 자동화가 우선순위를 올립니다.
2. 필요하면 작업함에서 담당자를 정합니다.
3. 답변과 처리 상태를 저장합니다. 기존 답변 API(`/admin/reviewer-support/:id/reply`, `/admin/business-inquiries/:id/reply`)를 그대로 씁니다.
4. 확인 과정은 내부 메모로 남깁니다.

## 권한과 개인정보

| 권한 | 할 수 있는 일 |
| --- | --- |
| `support.read` | 목록·상세 보기. 연락처는 보이지 않음 |
| `support.reply` | 답변, 상태 변경, 연락처 보기, 내부 메모 작성 |

- 연락처는 답변 권한이 있을 때만 응답에 포함합니다.
- 내부 메모(`support_notes`)는 요청자 화면·API에 나오지 않고, 남긴 뒤에는 수정·삭제할 수 없습니다. 요청자 개인정보를 메모에 옮겨 적지 않습니다.

## 하지 않는 일

- 문의 내용만으로 리뷰어를 제재하거나 스탬프를 회수하지 않습니다. 사실 확인이 필요한 경우 [분쟁](DISPUTE_MANAGEMENT.md)으로 접수합니다.
- 스탬프 문제는 원장을 확인한 뒤, 필요하면 `stamp.adjust` 권한자가 사유를 남겨 보정합니다. 잔액을 직접 고치지 않습니다.

## API

- `GET /admin/console/support?state=open|closed|all`
- `GET /admin/console/support/:kind/:id` (`kind`: `reviewer_case`·`business_inquiry`)
- `POST /admin/console/support/:kind/:id/notes` `{message}`
