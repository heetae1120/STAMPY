
# 리뷰어 서비스

Phase 04는 Phase 03의 로컬 작업 `c287fe0`에서 시작합니다. 원격 main `2c7a0b6`과 별도 디자인 브랜치 `d0616c5`는 비교 대상으로 유지했습니다. 사업자와 운영자 업무가 사용하는 캠페인 상태, 신청·체험, 리뷰·스탬프·스티커, 알림을 재사용합니다.

| 화면 | 업무 |
| --- | --- |
| `/experiences`, `/experiences/:id` | 필터, 맞춤 추천, 지도, 상세, 찜과 신청 |
| `/my`, `/my/profile` | 할 일과 새 알림, 프로필·관심사·채널 |
| `/my/experiences`, `/my/experiences/:id`, `/my/reviews` | 상태별 활동, 방문·배송, 리뷰 초안·보완·제출 |
| `/my/calendar`, `/my/bookmarks` | 월간·주간 일정, 일정 상세, 저장한 공고 |
| `/my/stats`, `/my/stickerbook`, `/my/stamps` | 개인 포트폴리오와 통계, 활동 등급, 업적, 기존 스탬프·스티커 |
| `/my/notifications`, `/my/support` | 내부 알림, 수신 설정, 문의와 답변 |
| `/admin` | 리뷰어 통계와 활동 제한, 예외, 추천 가중치, 등급·업적, 문의와 공지 |

개발 계정을 선택한 리뷰어는 `/my`에서 시작합니다. `/my/redemptions`는 기존 공개 데모 교환 내역으로 연결되며 Phase 05에서 서버 원장 연계를 검토합니다.

포트폴리오는 본인 전용입니다. 신청 담당 사업자에게 공유를 선택하면 사진, 소개, 지역, 관심사, 자기 신고 채널, 현재 등급을 추가로 표시합니다. 기존 신청서와 확인 가능한 활동 이력은 기존 담당 범위를 따릅니다. 배송지·연락처는 선정된 신청의 본인과 기존 배송 처리 권한을 가진 운영자에 한해 다룹니다.

[활동 운영](REVIEWER_ACTIVITY_POLICY.md) · [추천](RECOMMENDATION_RULES.md) · [등급](REVIEWER_LEVEL_SYSTEM.md) · [업적](ACHIEVEMENT_SYSTEM.md) · [화면 안내](REVIEWER_UI_GUIDE.md)
