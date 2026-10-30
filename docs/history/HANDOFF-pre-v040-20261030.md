# 다음 작업 인수인계 — VEREUM v0.3.1

2026-10-30. [PROJECT_STATE](../PROJECT_STATE.md)·[PROTOTYPE_V03](PROTOTYPE_V03.md)·[SECURITY_REVIEW](SECURITY_REVIEW_20261030.md) 우선. 사용자는 화면 검토안의 실제 개발/GitHub 반영과 캐릭터 첫선택 고정을 요청했고, 진행 중 보안 검사를 추가 요청했다.

## 완료한 구현

- 일일 completed는 문제 종료 상태(won/lost/revealed), acknowledged는 해설확인으로 분리. 메뉴/뒤로 가기로 답/보상을 재지급하지 않는다. 과거 미확인 결과와 같은 카드의 완료한 회복도 반영한다.
- pushState/popstate로 이전 화면/선택 섬/도감필터/스크롤·포커스를 복원. 상세는 뒤로 가기로 닫고 앞으로 다시 연다. 해설/보상 기록은 서버의 최신 상태를 조회한다.
- 힌트를 보기 위로 옮기고 오답 뒤 해당 영역에 초점을 준다. 의상 미리보기는 캐릭터/구입/착용이 함께 보이는 대화상자로 구현했다.
- 회복 목록/상세/결과는 공통 retryStatus로 라이프0/진행중/대기/가능 안내를 일치시킨다. 한국 날짜가 바뀌면 서버 상태를 다시 조회한다. 기존 차감/대기/보상 수치는 그대로다.
- 신규 시작은 외형 재확인 후 확정한다. setAvatar가 이미 확정한 다른 외형 요청을 AVATAR_LOCKED로 거부하며 동일 값 재전송은 멱등이다. 기존 사용자 외형과 의상·기록은 유지하고 변경 버튼을 제거했다. 회원가입/계정 기능은 구현하지 않았다.
- 파일: server/game.mjs·exploration.mjs, public/app.js·exploration-ui.js·exploration.css·새 experience-state.js, tests/experience-state·security·exploration·game, scripts/check·security-scan·security-boundary-probe. package0.3.1/schema3.

## 검증/실행

- npm test **33/33 PASS**, npm run check PASS. npm run security:scan 한정 발견0. **npm run security:probe는 SEC01 때문에 FAIL/exit1**이다. 일반 테스트 통과를 전체보안 통과로 보고하지 않는다.
- 실제 UI: 여성형 확인/취소/확정, 첫 카드직후 상단메뉴 완료, Back/Forward/상세/Escape와 도감 보유필터/포커스,390/320px 힌트,320px 미리보기·40P구입/착용·새로고침,0라이프 안내. QA 최종 여성형/망토/카드2/50P/라이프0. 브라우저 오류/경고 없음.
- QA .tmp/qa-v031-20261030.sqlite/4177은 종료. 캡처 design/qa/v031/ 보존. 사용자 DB 초기화 금지.
- 사용자용4173 서버를 새 코드로 재시작했다. 전후18테이블 모든행 그대로/integrity ok. 백업 .data/backups/pre-v031-20261030.sqlite. 프로세스 메타 .tmp/interactive-server.json. 동일 localhost주소/쿠키를 이어간다.
- GitHub는 비공개/기존 기본브랜치 codex/prototype-v0.2에 보관한다. 이전 미커밋 v0.3 변경도 이번 저장 범위다. 커밋과 원격 해시는 Git에서 확인한다.

## 남은 보안 이슈/다음 작업

1. SEC01: 기존 신규생성 /sessions·/discovery·/reviews·/retries가 새 라이프 경계를 공유하지 않음. 0라이프 상태의 합성 HTTP요청에서 legacy정답/ack로25P 증가를 재현했다. 기존 기록 읽기/이미 진행중인 세션 완료는 보존하면서 신규생성만 제한/통합하는 후속 정책이 필요하다. 이번에는 바꾸지 않았다.
2. SEC02: 실행Node24.16.0은 공식10/21 보안패치24.22.1보다 오래됨. OS전역 런타임을 임의 설치/변경하지 않았다. 공개 운영 전 보안패치와 재검사 필요.
3. UX06 결과다음버튼/UX08 최근카드/작은목표/문항의견 및27문항 난도·힌트 편집. 새섬/키즈/랭킹·실제과금은 후속이다.

원화/프롬프트/설계 이력 유지. [직전 인수인계 전문](history/HANDOFF-pre-v031-20261030.md). 신규세션은 완료/미완료를 추정하지 말고 이 문서와 실제 Git/DB를 대조한다.
