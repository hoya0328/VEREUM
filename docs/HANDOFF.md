# VEREUM 인수인계 — v0.4.0

2026-10-30. 사용자 승인: 남은 보안2건 수정·Node 업데이트·기록/보상 재검사·GitHub 반영 + 작은 캐릭터가 섬의 물음표로 걸어가 도착! 뒤 문제 카드 표시. [현재 상태](../PROJECT_STATE.md), [계약](PROTOTYPE_V03.md), [검증](TEST_REPORT.md), [보안](SECURITY_REVIEW_20261030.md).

## 구현

- server.mjs: 이전 신규POST4개410/LEGACY_CREATION_DISABLED. UI만 숨긴 것이 아니라 HTTP에서 닫았다. 기존 소유자 세션 GET/answer/ack/cancel·카드 열람은 유지. game.mjs의 내부 호환 함수는 이행/기존 기록/테스트용으로 남긴다. 새 API로 다시 공개하지 않는다.
- server/runtime.mjs: 최소24.22.1의Node24.x만 서버 시작. `.node-version`24.22.2. `scripts/run.mjs`가 npm start/dev/test/check/security:* 실제 자식 실행기를 보안패치된 Node로 선택한다. 구버전으로 서버를 직접 실행하면 거부된다.
- scripts/install-node-runtime.ps1: nodejs.org 공식 ZIP/SHASUMS256·OpenJS Authenticode·실행버전 확인 후 `.runtime/`에 설치. Git/정적 제공 제외. 이 PC의 전역 MSI 교체는1603/1730 관리자 권한 부족으로 실패했고 전역24.16.0을 유지했다. 서비스/검증은 전용24.22.2 사용. 다른 프로젝트/PATH 변경 없음.
- public/island-walk.js/css: 3섬 정사각 그림 좌표에 맞춘 길/다리 그래프, 이전 도착점에서 최단 경로. 지도 캐릭터48px/모바일36px, 물음표46px 이상 터치 영역. 기존 아트의 상하/회전/방향 전환 보행이며 별도 방향별 스프라이트/자유 이동 게임 엔진은 없다.
- app.js: 서버에 문항을 먼저 고정 → 취소 가능한 보행 → 도착! → native dialog 문제 시트 상승. 정답/힌트/결과는 최신 서버 응답. Back/메뉴 전환 취소 시 뒤늦은 팝업 방지, 열린 문제는 이어가기. 모달 Back/Forward/새로고침은 서버 재조회. 완료하면 물음표로 복귀하고 표시를 다시?로 바꾼다. reduced-motion에서는 이동/등장 애니메이션을 생략한다.
- schema3·27새문항/54이전난도/27이전연습·최초답·고유카드·포인트·XP·소유품·고정외형은 유지한다. 위치는 연출이며 문제/보상/라이프 권한 근거가 아니다.

## 실행/기록 보존

`npm start`/`start.cmd` → localhost4173. 기존 `.data/aneun-island.sqlite`와 쿠키 식별자 유지. 이행/업데이트 전 백업 `.data/backups/pre-v040-20261030.sqlite`. `.tmp/pre-v040-records.json`과 읽기 전용 대조 결과 `.tmp/v040-records-check.json`: 18테이블 전체행 동일/integrity ok. 실제 데이터/쿠키/해시는 Git에 넣지 않는다.

서버 프로세스 메타는 `.tmp/interactive-server.json`에 executable/PID/시각을 기록한다. 재시작 시 PID만 믿지 말고 경로/명령/시작시각을 대조한다. QA는 `.tmp/qa-v040-20261030.sqlite`4178 및 별도 motion fixture4179만 사용했다. QA 서버/탭은 종료하고 viewport를 원복했다. 일반4173은 전용Node24.22.2/HTTP200/최신보행CSS를 확인한 채 유지한다. 실제 사용자 문제를 QA로 풀지 않았다.

## 검증 및 다음

자동37/37·check·security:probe PASS, security:scan 검사 범위 발견0. 상세 명령 결과와 브라우저 증거는 TEST_REPORT에 기록한다. 보안 probe는 이제4개경로410/증가0P일 때만PASS이며 예상 외500도실패한다. 기존 활성 호환 세션은0라이프에서도 원래3문제/보상을 완료할 수 있으나 새세션은 만들지 못한다. 이는 의도한 이행 경계다.

다음: 창업자 체험 피드백,27문항 편집, 최근 카드/결과 CTA. PC 전역 Node 설치는 별도 관리자 권한 필요. 운영 인증/결제/계정복구/대규모 콘텐츠는 구현되지 않았다. 비공개 기존 GitHub 기본브랜치에 승인된 범위만 commit/push. 공개 배포는 별도 요청 필요. [직전 인수인계](history/HANDOFF-pre-v040-20261030.md).
