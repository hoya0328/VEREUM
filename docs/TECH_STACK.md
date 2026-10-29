# 기술 구성 — 앱 v0.2

**확정 서비스명: VEREUM.** 2026-10-30 창업자가 이름을 확정했다. 이전 문서·시안의 ‘아는섬’은 이력이며 현재 표시명과 저장소는 VEREUM을 사용한다. 기존 DB 파일명·쿠키는 기록 보존을 위해 유지한다. GitHub 1차 정리: [GITHUB_CHECKPOINT](GITHUB_CHECKPOINT.md).

갱신: 2026-10-30. 출시용 전체 스택이 아닌 로컬 프로토타입 범위다.

- Node.js24+ 내장 node:http / node:sqlite / node:test. 실행·검증의 외부 npm 의존성 없음.
- 브라우저 HTML/CSS/ES 모듈. app.js는 라우팅/이벤트/꾸미기, adventure-ui.js는 학습·도감 렌더, adventure.css는 추가 반응형 규칙. 승인된 그림/밝은 테마 유지.
- server/question-bank.mjs: 실제54문항·18난도묶음·정답 허용값·출처. server/content.mjs는9개념/세섬/기존27연습문항/보상 기본값을 유지한다. QUESTION_BANK_V2_DRAFT.json은 기획 초안이며 런타임 데이터가 아니다.
- SQLite 단일 파일, foreign_keys/WAL/busy_timeout·트랜잭션·고유 키. PRAGMA user_version=2, additive migration. v1 learning 기반 카드와 기존 세션 답을 보존한다. 신규버전 DB를 이전 앱으로 열지 않는다.
- 기존 테이블 players/learning/sessions/ledger/inventory에 cards, exposures, daily_discoveries, personal_usage, retry_wallet, question_attempts, activity를 추가했다. sessions는 콘텐츠 버전/고정 문항 스냅샷을 저장한다.
- 게스트 쿠키256bit의 SHA-256 해시만 저장. 소유권·Host/Origin/JSON·본문16KB 제한, public/만 정적 제공, CSP. 사전 응답에 정답·허용답 없음.
- 랜덤 배정과 날짜/보상/토큰은 서버 소유. 테스트에서 시계·추첨기를 주입한다. 변형 단답은 정규화+허용 목록만, 의미 AI 채점 없음.
- 저장 .data/aneun-island.sqlite, QA .tmp/qa-v02-20261030.sqlite. 일반 DB와 테스트 DB 분리. 서버는127.0.0.1에만 바인딩한다.
- 그림: 기존 PNG 원본·프롬프트·WebP 보존. 망토 남녀 이미지·배지 SVG 레이어 재사용. 이번 기능 개발로 이미지 생성/API 비용/호스팅 리소스 추가 없음.
- 실행 start.cmd 또는 npm start, 검증 npm test / npm run check. VS Code workspace와 기존 개발 설정 보존.

공개 운영 인증·계정/복구·결제·배포는 후속 범위다. 과거 기술 기록은 history/docs--TECH_STACK-pre-app-v02-20261030.md에 보존했다.
