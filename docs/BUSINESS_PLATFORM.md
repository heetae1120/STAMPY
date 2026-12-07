
# 사업자 서비스

Phase 03의 기준은 이전 로컬 구현 `5dadc34`입니다. `feature/phase-03-business-platform`에 사업자 업무를 추가했습니다. 원격 `main` `2c7a0b6`과 별도 디자인 브랜치 `d0616c5`는 비교 대상으로 사용했습니다. 디자인 브랜치와는 제휴 페이지 및 페이지 스타일에서 변경 범위가 겹칩니다. [기준과 브랜치](MASTER_PLAN.md)

## 진입 경로

| 경로 | 용도 |
| --- | --- |
| `/brands` | 공개 소개, 업종별 활용 예시, 절차, 상품과 상담. 로컬 개발 서버는 비용 계산·DB 상담을 지원합니다. 정적 빌드의 기존 상담 폼은 브라우저 데모입니다. |
| `/campaign-ops` | 개발 계정 선택. 새 사업자, 활동 사업자, 운영자, 리뷰어 계정을 제공합니다. |
| `/business` | 지표, 해야 할 일, 캠페인, 예정 일정, 최근 활동, 승인 콘텐츠 |
| `/business/brands`, `/business/venues` | 브랜드·매장 등록, 수정, 확인 상태, 관련 캠페인 |
| `/business/campaigns`, `/business/campaigns/new`, `/business/campaigns/:id` | 검색, 필터, 5단계 폼, 상태·일정·신청·리뷰·보고서·복제 |
| `/business/applicants`, `/business/reviews`, `/business/reports` | 각각의 업무를 진행할 캠페인 선택 |
| `/business/services`, `/business/inquiries`, `/business/notifications`, `/business/settings` | 견적, 문의와 답변, 내부 알림, 업무 이메일 |
| `/admin` | 기존 운영 콘솔과 사업자 디렉터리·매장 검증·선정 후보·상품 구성·문의 |

개발 서버의 주소는 기본적으로 `http://127.0.0.1:8080/STAMPY/`입니다. 계정과 업무 데이터는 로컬 DB에서만 관리합니다. 기존 GitHub Pages 배포와 브라우저 데모 데이터는 별도로 동작합니다. 정적 빌드에는 사업자 센터 청크와 개발 계정 전환 API가 포함되지 않습니다.

[업무 흐름](BUSINESS_WORKFLOW.md) · [권한](BUSINESS_PERMISSIONS.md) · [상품 정책](SERVICE_PRODUCT_POLICY.md) · [화면 안내](BUSINESS_UI_GUIDE.md)
