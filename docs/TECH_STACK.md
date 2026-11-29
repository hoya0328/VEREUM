# 현재 기술 구성 — v0.11 / 2026-11-29

Node24.22.2의 기본 HTTP/SQLite/test runner/crypto/zlib와 브라우저 ES 모듈, runtime 외부 의존성0을 유지한다. 개인 도감/메모/요약/복구/의견 테이블4개를 schema3에 추가하며 기존 값을 보존한다. [v0.11 계약](PERSONAL_KNOWLEDGE_V011.md)·[현재 구조](ARCHITECTURE.md). public/만 정적 제공하며 .data/server/tests/원화 제작본은 서빙하지 않는다.

실행 디자인은 journal.css, Cormorant와 공식 Pretendard 서브셋·Lucide를 자체 제공한다. 공개 파일 ETag·개인API no-store gzip·공개 안내 전용 SW를 구분한다. `npm run test:migration`은 원본 읽기 전용 복사로 검사하고, `feedback:review`는 비공개 읽기 전용 검토, `benchmark:library`는 합성939도감 측정이다. 실제 모바일 네이티브 패키지/운영 HTTPS·계정 서버는 후속이다.

---

# 현재 기술 구성 — v0.3 / schema3

> 2026-11-04 v0.7 추가: 검수900 출제·이전27 보관·새 도감/해설/식별 경계는 [v0.7 계약](PROTOTYPE_V07.md)과 [현재 상태](../PROJECT_STATE.md)를 우선한다. 라이프/보상/schema3·기존 기록은 유지한다. 아래 수치는 이전 구현 이력이다.

> **현재 v0.4.0:** Node24.22.2(최소24.22.1의24.x), `.node-version`/scripts/run.mjs/전용 `.runtime` 설치. PC 전역24.16.0은 관리자 설치가 별도 필요하다. 이전 신규학습POST4개410, 기존 진행 완료/기록/보상 유지. public/island-walk.js/css의 길·다리 경유 보행/도착!/문제 시트 추가. schema3/서버 권한/콘텐츠/보상 수치는 동일하다. [현재 보안 재검사](SECURITY_REVIEW_20261030.md)가 아래 이전 상태보다 우선한다.

> **현재 v0.3.1:** 완료/해설확인 분리, History 복원, 보기 위 힌트·의상 미리보기 대화상자, 일관된 라이프 안내와 첫 캐릭터 고정을 실제 구현했다. 기존 학습/보상 수치·schema3·기록은 유지한다. 회원가입은 없다. [현재 계약](PROTOTYPE_V03.md)·[보안 미해결2건](SECURITY_REVIEW_20261030.md)이 아래 과거 설명보다 우선한다.

기존 Node24/HTTP/SQLite/ES 모듈 구조와 public/ 정적 경계를 유지한다. server/exploration.mjs가 Game을 확장하고 기존 v1/v2 기록을 삭제하지 않은 채 explore\_\* 테이블을 추가한다. 새 27문항은 server/exploration-bank.mjs, 새 UI는 public/exploration-ui.js·exploration.css·card-art.js, 제어기는 app.js다. 기존 question-bank.mjs는 이전 기록 호환용이다.

날짜·대기 시각·라이프·답·고유 카드/포인트는 서버 소유. 테스트 시계/추첨기 주입, HTTP/이행 검사 포함. 기존 패키지/자산을 유지하고 의존성·키·외부 서비스 추가 없음. [현재 계약](PROTOTYPE_V03.md) 우선.

---

## 이전 문서 이력 — 상충하는 규칙은 위 최신 계약 우선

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
