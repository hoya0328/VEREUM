# 2026-12-01 — v0.14 실행 경계

로컬 Node/SQLite와기존DB를유지한다. 공용server/api-routes.mjs를NativeHTTP와선택적SitesWorker가공유한다. Worker는별도메모리SQLite어댑터/D1 revision CAS/체크섬/최근8백업/실제변경없는읽기무쓰기/용량제한을사용하는owner-private검증환경이다. [설계·한계·복구](HOSTING_V014.md). 기존데이터/권한/보상/schema3와추가조선카드ID는불변이다.

---

# v0.12 확장

knowledge-trails가서버에서소유별진도를계산하고knowledge_trail_preferences에목표만저장한다. POST /api/explore/trails/preference는현재쿠키신원과엄격한body만사용한다. card-tools는공개카드내용의비교/기기내이미지생성을담당하고knowledge-tools-controller가abort/세대/연결범위와Blob수명을관리한다. reading-preferences는비밀이아닌기기글자크기만보관한다. 기존schema3/학습·보상/HTTP·SQLite경계는유지한다. [상세계약](EXPANSION_V012_20261130.md).

---

# 현재 구조 — v0.11 / schema3

Node24.22.2 기본HTTP·SQLite/WAL·브라우저ESM을 유지한다. `server/personal-library.mjs`는 소유 카드의 저장/메모/revision, `personal-summary.mjs`는 개인7일/수집 요약, `record-recovery.mjs`는 해시 키/준비 쿠키와 수신 증명, `content-feedback.mjs`는 실제 본 해설의 개인 의견을 담당한다.4테이블 추가 방식이며 이전 행/세션/ID/보상은 보존한다. [API·소유권 계약](PERSONAL_KNOWLEDGE_V011.md)·[보안](SECURITY_REVIEW_20261129.md).

프론트는 `personal-library.js`/`personal-space.js`/`record-recovery.js`/`content-feedback.js`/`service-information.js`를 app.js가 조합한다. recordScope는 화면/초안 분리용이며 인증 권한이 아니다. 키 원문은 URL/history/내보내기/로그에 없다. service-worker는 공개 안내4개만 캐시한다. 공개 파일 ETag와 일반 개인JSON의 no-store gzip(인증 제외)을 구분한다. 날짜 formatter는 재사용하고 전역/로컬 기록을 임의로 초기화하지 않는다.

---

# 최신 구현 — v0.3 / schema3

**최신 v0.5.2 UI:** experience-state.islandProgress가 서버가 보고한 보유/총수/새 후보 수로 완료·다음 섬을 선택한다. 탐색/회복 권한은 기존 서버가 계속 결정한다. exploration-ui의 공통 result는 요약/행동→카드→해설 DOM을 쓰고 PC grid/모바일 column으로 표시한다. island-walk는 완료 체크를 보존한다. 서버/API/DB 변경은 없다. [검증](UI_FIXES_20261102.md).

**최신 v0.5.1(2026-11-02):** public/api-client.js는 요청 제한·오류, daily-discovery.js는 서버 배정→상태 반영→연출과 취소 경계, daily-draw.js는 카드 표현만 담당한다. server/http-input.mjs에서 URL 인코딩/NUL·정확한 JSON 미디어 타입·16KiB 바이트 제한·UTF-8 결합을 검증한다. 서버의 신원/권한·답/보상·DB/schema3는 유지한다. npm run verify로 회귀·구문·디자인·비밀정보/이력·이전 API 우회를 확인한다. [최신 검사](SECURITY_REVIEW_20261102.md).

**최신 v0.5.0(2026-11-02):** 실제 앱에 승인된 공통 디자인을 적용했다. public/design-tokens.css는 검토용 design/system/tokens.css와 check로 동기화한다. public/design.css가 이전 호환 CSS 뒤의 최종 표현 레이어이며 daily-draw.js는 서버 배정 후 시각 연출만 담당한다. API/서버/스키마/보상과 보행 좌표는 유지한다. 검토 서버4182와 실제 앱4173은 계속 분리한다. [구현/검증](DESIGN_IMPLEMENTATION_20261102.md). 아래의 ‘시안만 적용’ 설명은 준비 단계 이력이다.

**2026-11-02 디자인 작업 경계:** 실행 앱은 v0.4.0이며 [PROJECT_STATE](../PROJECT_STATE.md)·[현재 계약](PROTOTYPE_V03.md)·[현재 보안 보고서](SECURITY_REVIEW_20261030.md)를 우선한다. 이번 디자인 세팅은 앱/API/DB를 변경하지 않았다. design/review-20261102의 가상 화면만 design/system/tokens.css를 사용한다. scripts/preview-design.mjs는 loopback4182에서 고정된 시안 파일/실행용 WebP·SVG만 제공하고 API/DB 접근이 없다. `public/` 앱으로 시안 폴더를 연결하거나 원본 파일 전체를 HTTP로 노출하지 않는다. 실제 UI 적용은 [DESIGN_SYSTEM](DESIGN_SYSTEM.md)의 공통 부품부터 진행한다.

> **현재 v0.3.1:** 완료/해설확인 분리, History 복원, 보기 위 힌트·의상 미리보기 대화상자, 일관된 라이프 안내와 첫 캐릭터 고정을 실제 구현했다. 기존 학습/보상 수치·schema3·기록은 유지한다. 회원가입은 없다. [현재 계약](PROTOTYPE_V03.md)·[보안 미해결2건](SECURITY_REVIEW_20261030.md)이 아래 과거 설명보다 우선한다.


브라우저 app.js → /api/explore/* → ExplorationGame(Game 확장) → SQLite. 신규 문항은 exploration-bank.mjs, 렌더/스타일/카드아트는 exploration-ui.js/exploration.css/card-art.js다. explore_settings/lives/losses/cards/encounters/daily를 추가하고 기존 v1/v2 테이블/API와 기록을 유지한다. 고정 문항 스냅샷·1개 활성 문제·정답 비공개·트랜잭션/고유키로 답/라이프/보상을 결정한다. [현재 계약](PROTOTYPE_V03.md)이 아래 이력보다 우선한다.

---

## 이전 문서 이력 — 상충하는 규칙은 위 최신 계약 우선

# 최신 구현 v0.2 / schema2 (2026-10-30)

기존 Node/SQLite 구조 유지. question-bank.mjs 54문항, adventure-ui.js/adventure.css 추가. cards/exposures/daily_discoveries/personal_usage/retry_wallet/question_attempts/activity, 선호분야/콘텐츠버전·세션스냅샷 추가. GET카드상세는메타정보, POST읽기는해설+노출추적. discovery/retries/reviews/preference API를 추가하고 소유권/정답비공개/트랜잭션을 유지한다. [TECH_STACK](TECH_STACK.md)·[PROTOTYPE_PLAN](PROTOTYPE_PLAN.md)이 아래 이력보다 우선한다.

---

## 이하 이전 문서 이력 — 최신 구현과 다르면 위 계약 우선

# 성인용 MVP 설계·구현 경계 v0.4

갱신: 2026-10-30. [PROTOTYPE_PLAN](PROTOTYPE_PLAN.md)·[TECH_STACK](TECH_STACK.md)이 아래 개념 설계를 대체한다.

브라우저 public/app.js → 동일 출처 Node HTTP(server.mjs) → Game(server/game.mjs) → SQLite. 정적 파일은 public/만 제공. 정답·보상·재고·잔액은 서버가 결정한다.

| 테이블 | 책임 |
| --- | --- |
| players | 게스트 토큰 해시, 외형·잔액/XP·착용 슬롯 |
| learning | 사용자/개념 고유 발견·최초 정오답·다음 복습·성공 이력/현재 상태 |
| sessions | 소유 사용자·고정 문제/변형/순서·최초 답·확인·보상·진행. 활성1개 |
| ledger | 사용자/이벤트 고유 키·날짜·포인트/XP 변동. 잔액과 같은 트랜잭션 |
| inventory | 사용자/아이템 고유 소유. 구입과 차감 함께 확정 |

GET state/session/card/export, POST avatar/session/answer/ack/purchase/equipment. 경로는 server.mjs. 다른 게스트 접근 차단. JSON16KiB·Origin/Host 검증, HttpOnly·SameSite=Lax 쿠키. 공개 운영용 인증은 아니다.

답 제출 후 해설, ack에서 카드·포인트·복습 확정. 중복 요청은 최초 답/적용 보상 유지. 불확실한 응답 뒤 재조회. 미응답 복습 중 도감 해설 차단. 이전 도감/연습 노출 기록은 후속이다.

쿠키 유실 복원·계정 병합·콘텐츠 버전 교체·운영 백업 복구 리허설은 없다. 기존 SQLite를 파괴적으로 초기화하지 않는다. JSON 내보내기는 조회용이며 복원 기능이 아니다.

---

## 이하 v0.3 구현 전 설계 이력 — 현재 미구현 상태를 뜻하지 않음

작성: 2026-10-29. 현재 범위는 [PRD.md](PRD.md)·[SCREENS.md](SCREENS.md)의 UX와 기록·보상 경계다. 서버·DB·프레임워크·호스팅을 선택하거나 제품을 구현한 문서가 아니다.

## 역할과 학습 계약

캐릭터 선택 계약(2026-10-30): 사용자별 `avatarVariantId`는 `male` 또는 `female` 외형 ID다. 실제 성별 정보·학습 능력·가격·보상을 나타내지 않는다. 선택 중 초안과 확정값을 분리하고, 변경은 학습 세션·잔액·보유 재화를 수정하지 않는다. 첫 확정 후 학습 시작, 다음 접속에는 확정 외형 복원이다. 현재 시안은 클라이언트 상태이며 실제 계정 소유·서버 저장 검증은 후속이다.

카드·포인트·캐릭터 의상은 후속 표현/경제 설계다. 개념 기록·발견·기억과 외형 보유/장착을 분리하고, 카드 보유를 숙달로 판정하지 않는다. 향후 보너스 보상·꾸미기 차감은 서버의 중복 처리 방지·보유 권한 검증이 필요하다. 현재 시안에 정답 보너스·의상 상점을 구현한 것은 아니다.

| 영역 | 책임·담당 | 경계 |
| --- | --- | --- |
| 편집·콘텐츠 | AI 초안, 창업자 검수 | 개념·문항·오답·해설·원자료·검수일. 검수한 버전만 노출 |
| 체험 화면 | 향후 프런트엔드, 현재 AI 시안 | 시작·답변·해설·결과·기록 표시. 카드·매거진은 같은 학습 모델 사용 |
| 학습 기록 | 향후 앱/서버 구현, 이번에는 개념만 정의 | 최초 답과 복습 답 구분, 중복 보상 방지, 최신 성공·실패 이력 |
| 계정·저장 | MVP의 최소 기반, 구현 방식은 후속 설계 | 첫 경험은 게스트. 지속 학습·복습·설치 기록은 계정별 저장·복원. 로그인 수단·병합 규칙은 구현 설계에서 명세 |
| 구독·결제 | 후속 설계 | 가격·혜택·주기 결정 후 착수. 이번 시안에 포함하지 않음 |

개념 모델: `Concept(id, audience=adult, domain, readingLevel?, title, explanation, sources, contentVersion, publicationStatus)`, `Question(id, conceptId, variantId, role, options, correctAnswer, contentVersion)`, `Attempt(ownerId, sessionId, questionId, firstOrReview, selectedAnswer, explanationAcknowledgedAt?, occurredAt)`, `LearningRecord(ownerId, conceptId, discoveredAt, recalledAt?, lastReviewedAt?, nextReviewAt, needsReview)`.

`appliedAt`과 별도 이해 뱃지는 현재 필수가 아니다. 당장 학습한 사실·지연 기억 확인·다시 보기 상태를 제공한다. 콘텐츠의 대상은 성인으로 명시하며 아동용 문항·가족 계정·보호자 권한은 현재 모델에 추가하지 않는다.

‘카드’는 이 모델의 필수 엔티티가 아니다. 상징 그림·표지·레이아웃은 표현 메타데이터이며 개념별 학습 기록의 의미를 바꾸지 않는다.

분야별 섬은 `Region(domain, theme, landmark)`과 사용자별 탐험 진행을 학습 기록에 연결하는 표현 경계다. 창업자는 마을 1곳+기본 3개 섬을 확정했다. 마을 설치물과 섬의 학습 진도를 분리하며 세션·복습·보상은 모든 섬을 합친 계정 단위로 관리한다. [WORLD_STRUCTURE.md](WORLD_STRUCTURE.md) 참조. 이번에는 목적지 선택·출항·도착·퀴즈·귀환의 클라이언트 시안을 만들었다. 지형 생성·별도 게임 엔진·실제 DB 변경은 구현하지 않았다. 추가 분야는 검수된 콘텐츠와 테마 데이터를 준비한 뒤 순차적으로 추가한다.

게임형 시안의 `AdventureProgress`와 `DecorationInventory`는 학습 기록에서 파생되는 별도 표현·보상 모델이다. 모험 레벨·코인이 기억 확인 상태를 변경하지 않으며 개념의 해설 확인당 보상을 한 번만 부여한다. 실제 저장·서버 계약은 선정하지 않았고 현재는 로컬 시뮬레이션이다.

실제 MVP는 세션의 문제 구성을 시작 시 고정하고, 최초 답·해설 확인·다음 이동·보상을 중복 요청에도 일관되게 처리해야 한다. 복습 답변은 정답·해설 공개 전 기록하고 최초 학습 시점·예정 시점·해설 노출 여부로 유효성을 구분한다. 개념·일일 복습의 보상 키와 소품 구매·설치 변경에는 중복 처리 방지 조건이 필요하다.

2026-10-30 시안 계약: `Session(region, step, answers[3], ack[3], practice)`로 한 섬의 묶음을 고정한다. 잠깐 쉬기는 세션을 보존하고, 선택지의 최초 답과 해설 확인을 분리한다. 해설 확인 때 개념 기록을 한 번 반영한다. 첫 묶음에서 발견 최대 3개, 이후 시안의 다른 묶음은 기록·보상을 늘리지 않는 연습이다. 추천 기본값은 생활경제이며 부두에서 첫 항로를 바꿀 수 있다. 실제 서비스의 날짜 경과·서버 권한·복습 스케줄·네트워크 재시도는 구현 전이다. 최신 시안은 별도 상태 이름을 사용해 이전 시안 기록을 덮어쓰지 않는다.

소유 경계: 사용자는 자기 학습·모험·보유·설치 기록만 읽고 변경한다. 클라이언트가 잔액·경험치·기억 상태를 직접 확정하지 않는다. 운영자는 검수한 콘텐츠의 공개 상태·정정 버전을 관리하며 사용자 비공개 기록과 콘텐츠 편집 권한을 분리한다. 이런 경계는 요구사항이며 아직 API·DB 정책으로 구현·검증하지 않았다.

UX 이벤트 초안: `session_started`, `question_answered`, `explanation_acknowledged`, `session_completed`, `archive_opened`, `review_completed`. 공통 값은 세션 ID·문항/개념 ID·콘텐츠 버전·시각으로 제안하며, 원시 답의 서버 전송 범위·보존 기간·계정 연결은 실제 구현 전에 정한다. 서버 API·분석 제공자는 아직 선택하지 않았다.

## 권한·실패·보류

이번 화면은 로컬 시뮬레이션이다. 정답을 클라이언트에 포함하며 경쟁·결제 보안에 사용할 수 없다. 실제 경쟁 점수·유료 접근 권한은 서버 검증 설계가 필요하다.

게스트와 계정 사용자의 기록 소유권, 병합·보존·삭제 규칙은 실제 저장 기능 설계 전 명세한다. 이미 기록된 개념·보상은 병합 때 중복 합산하지 않는다. 저장 실패를 완료로 표시하지 않고, 콘텐츠 오류·버전 변경 때 기록 재해석 규칙도 분리한다.

배포·인증·DB·API·AI 호출·비밀키·마이그레이션·백업은 이번 범위에서 구현하지 않는다. 실제 제품 개발 요청 시 [HANDOFF.md](HANDOFF.md)의 UX 수용 기준을 출발점으로 경계를 확정한다.

## 호스팅 소유 계정 — 2026-12-01 정정

모든 서비스 소유/배포 계정은letshoya@gmail.com이다. 활성호스팅ID는현재없으며이전타계정ID와생성물은격리했다. 빌드전30분내실제owner/정확한프로젝트확인을요구한다. 이는로컬운영체크포인트이며클라우드인증/소유권이전수단은아니다. [현재제한과재개](HOSTING_OWNERSHIP_20261201.md).
