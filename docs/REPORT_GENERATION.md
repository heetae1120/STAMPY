# 결과 보고서 생성 (Phase 07-F)

사업자가 캠페인 결과를 PDF·CSV 파일로 받는 방법과 그 기준을 정리한다. 접근 권한은 `REPORT_ACCESS_POLICY.md`를 본다.

## 보고서 종류

| kind | 이름 | 대상 | 조건 |
| --- | --- | --- | --- |
| `interim` | 중간 보고서 | 캠페인 1개 | 공개된 자기 조직 캠페인이면 언제든 |
| `final` | 최종 결과 보고서 | 캠페인 1개 | 상태가 `completed` 또는 `archived`여야 함. 아니면 422 `CAMPAIGN_NOT_COMPLETED` |
| `comparison` | 캠페인 비교 보고서 | 캠페인 2~5개 | 모두 자기 조직 캠페인 |
| `period` | 기간 성과 보고서 | 기간(`period`, `from`, `to`, `cohort`) | 성과 분석 대시보드와 같은 기간 규칙 |

## 흐름

1. `POST /business/report-files` `{kind, campaignIds?, period?, from?, to?, cohort?}`
   - 성과 분석과 같은 KPI 엔진(`kpi-2026.12-v1`)으로 수치를 계산해 `generated_reports.snapshot`(jsonb)에 저장한다.
   - 보고서 id는 서버가 만드는 무작위 UUID다. 순번 id를 쓰지 않는다.
   - 조직당 한 시간에 20개까지 만든다(429 `RATE_LIMITED`).
   - 감사 로그 `report.generate`.
2. `GET /business/report-files[?campaign_id=]` 목록, `GET /business/report-files/:id` 스냅샷 전체.
3. `GET /business/report-files/:id/pdf`
   - 저장된 PDF(`report_renders`, status `ready`)가 있으면 그대로 보낸다.
   - 없으면 트랜잭션을 끝낸 뒤 로컬 헤드리스 Chromium으로 렌더링하고, 결과를 `report_renders`에 저장한 다음 보낸다.
   - 브라우저가 없거나 실패하면 `report_renders`에 `failed` 행과 오류를 남기고 503 `PDF_UNAVAILABLE`을 돌려준다. 인쇄용 HTML을 PDF라고 내려주지 않는다.
4. `GET /business/report-files/:id/csv` 같은 스냅샷을 긴 형식 CSV로 보낸다.
5. 내려받을 때마다 `report_download_events`와 감사 로그 `report.download`를 남긴다. 사용자당 10분에 30번까지(429).

## 스냅샷에 들어가는 것

- 보고서 제목, 사업자명, 데이터 기준 시각, 지표 버전, 추천 규칙 버전, 지표 정의 전체
- 캠페인별: 기본 정보(제목·상태·유형·브랜드·매장·모집 목표·일정), 인원 집계, 비율, 평균 소요 시간, 단계별 인원, 채널별 결과, 승인 콘텐츠 URL **개수**, 이전 캠페인 비교, 사업자가 입력한 비용 합계·단가, 재진행 제안
- 비교 보고서: 가중 평균·단순 평균
- 기간 보고서: 기간 요약, 이전 기간 비교, 단계별 인원, 채널, 캠페인별 요약

들어가지 않는 것: 리뷰어 닉네임·계정 id·연락처, 콘텐츠 URL 자체, 운영자 메모, 내부 리워드 단가(`unit_cost`), 다른 조직 캠페인.

스냅샷은 append-only다. 이후 데이터가 바뀌어도 이미 만든 보고서는 바뀌지 않는다. 새 수치가 필요하면 보고서를 다시 만든다(새 id).

## PDF 렌더링

- `server/reports/pdf.mjs`: Chromium을 `--headless=new`로 띄워 DevTools 프로토콜(`Page.printToPDF`)로 A4 세로 PDF를 만든다. 유료 PDF API를 쓰지 않는다.
- 브라우저 경로: `STAMPY_CHROME` 환경 변수 → `/opt/pw-browsers/chromium`, `/usr/bin/chromium`, `/usr/bin/google-chrome` 등. root로 실행하면 `--no-sandbox`를 붙인다.
- 렌더링마다 임시 프로필·HTML 파일을 만들고 끝나면 지운다. 동시 2건, 건당 30초 제한.
- `server/reports/template.mjs`: 스냅샷 → HTML. 모든 값은 HTML 이스케이프한다. 글꼴은 저장소의 Pretendard를 file URL로 불러와 PDF에 포함된다(외부 네트워크 불필요). 꼬리말에 사업자명·보고서 번호 앞 8자리·쪽 번호.
- 색은 DESIGN.md 토큰(ink 글자, grape 단색 막대, ivory 표 머리). 막대 옆에 숫자를 함께 적어 색만으로 정보를 전달하지 않는다.

## CSV 형식

- 열: `구분, 종류, 항목, 값, 단위, 분자, 분모`. 한 행에 값 하나(긴 형식)라 스프레드시트에서 피벗하기 쉽다.
- UTF-8 BOM, CRLF, 모든 칸 따옴표. `= + - @`·탭·줄바꿈으로 시작하는 칸은 앞에 `'`를 붙여 수식 실행을 막는다(`server/analytics/exports.mjs`).
- 비율은 0.1, 배수는 0.01 단위로 반올림. 계산 불가는 빈 칸.

## 재진행 제안 (`server/reports/recommend.mjs`, `rec-2026.12-v1`)

캠페인 하나의 KPI만 읽는 규칙이다. 리뷰 내용의 긍정·부정, 평점, SNS 반응은 입력에 없다. 자동으로 적용하지 않는다.

| id | 조건 | 제안 | 복제 초안 미리 채움 |
| --- | --- | --- | --- |
| `partial` | 캠페인 진행 중 | 현재까지 기록 기준이라는 안내 | — |
| `insufficient` | 유효 신청 5명 미만 | 판단 보류(이후 규칙 생략) | — |
| `low_demand` | 모집 경쟁률 < 1 | 모집 기간 연장 또는 인원 축소 | 모집 인원 = 유효 신청자 수 |
| `low_fill` | 경쟁률 ≥ 1, 충족률 < 80% | 선정 기준 재확인 | — |
| `high_demand` | 경쟁률 ≥ 3, 충족률 ≥ 100% | 같은 조건 재진행·인원 확대 | 모집 인원 = min(유효 신청, 올림(목표×1.5)) |
| `experience` | 체험 완료율 < 80% | 체험 안내·일정 조율 강화 | — |
| `submission` | 리뷰 제출율 < 80% | 제출 안내 강화·기간 조정 | — |
| `deadline` | 마감 준수율 < 70% | 작성 기간 연장 | — |
| `guide` | 보완 요청 받은 인원 ÷ 제출 인원 ≥ 50% | 미션·가이드 문구 명확화 | — |
| `channel` | 승인 콘텐츠가 있는 채널 2개 이상 | 승인 콘텐츠가 가장 많은 채널 안내(성과 단정 안 함) | — |
| `steady` | 주의 항목 없음, 선정자 대비 승인 완료율 ≥ 80% | 현재 방식 유지 | 모집 인원 = 기존 목표 |

각 제안은 사용한 수치(`evidence`)를 함께 보여준다. "재진행 초안 만들기" 링크는 `?tab=clone&quota=N`으로 복제 화면을 열 뿐이고, 사업자가 날짜·인원을 확인하고 직접 저장해야 초안이 생긴다. 복제는 감사 로그 `campaign.clone`(대상: 원본 캠페인, 캠페인: 새 초안)을 남긴다.

## 화면

- 사업자 › 캠페인 › 보고서 탭: 재진행 제안, 결과 보고서(중간 보고서 만들기, 완료 캠페인이면 최종 결과 보고서 만들기, 목록, PDF·CSV 내려받기)
- 사업자 › 성과 분석: 이 기간 보고서 만들기, 비교 중이면 비교 보고서 만들기
- 관리자 › 분석 센터 › 보고서 이력: 생성·렌더 상태·다운로드 수(`report.read`)

## 운영 메모

- 배포 서버에 Chromium이 없으면 PDF만 503이 되고 CSV·화면은 계속 동작한다. `STAMPY_CHROME`으로 경로를 지정한다.
- 렌더 결과(bytea)는 보고서당 보통 50~150KB다. 정리(삭제) 기능은 만들지 않았다(append-only). 보존 기간 정책은 운영 결정이 필요하다.
