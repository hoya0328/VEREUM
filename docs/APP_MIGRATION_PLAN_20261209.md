# 새 디자인(오늘의 한 장) 앱 적용 계획 — 2026-12-09

상태: **구현됨(커밋 전)** — 결정 3건 확정(AGENTS.md·DECISIONS.md 기록), 단계 1~4와 단계 5의 검증까지 진행. 아래 "구현 결과" 참고. 옛 화면·기존 기록·규칙은 그대로. 설계는 [APP_DESIGN_V2_20261209.md](APP_DESIGN_V2_20261209.md), 흐름은 [FLOW_PLAN_20261208.md](FLOW_PLAN_20261208.md), 시안은 [flow.html](../design/card-concepts-20261208/edition/flow.html).

## 0. 시작 전에 막혀 있는 것 (창업자 결정)

AGENTS.md에 확정 규칙으로 적힌 것과 새 설계가 충돌한다. 아래 3건이 정해지기 전에는 1단계 이후를 시작하지 않는다.

| 결정 | 충돌하는 현재 규칙 | 권고 |
| --- | --- | --- |
| 목숨 3개·카드당 10분 대기를 새 화면에서 없앨지 | 하루 목숨 3, 하루 카드당 손실 1, 10분 회복 대기(서버 강제) | 새 화면에서는 적용 안 함. 기존 기록은 보존 |
| 하루 문제 수(오늘 1 + 3문제 한 판 2번 = 7) | 일일 발견은 하루 1회 고정 | 베타 7, 지표 보고 조정 |
| 틀린 뒤 나중에 맞힌 문제에 카드 지급 | 오답 후 해설 공개는 카드 없음 | 지급(증거 원칙) |

아바타 선택 화면 제거도 같은 결정에 묶인다. 기존 이용자의 외형·의상·소유 기록, 서버의 변경 거부 규칙은 유지한다.

## 1. 현재 구조에서 확인한 사실

- 서버 핵심은 `server/exploration.mjs`(730줄). 목숨 `explore_lives`, 손실 `explore_losses`, 카드 `explore_cards(assisted)`, 만남 `explore_encounters(mode, retry_at, question_json)`, 일일 `explore_daily`.
- 경로는 `server/api-routes.mjs`(82줄)가 두 전송 방식(HTTP·Sites 어댑터)에 공통 사용. 새 경로는 여기 한 곳에 추가한다.
- 화면은 `public/app.js` 1,767줄 한 파일 + 기능별 모듈(`mobile-home.js` 110, `daily-draw.js` 93, `collection-ui.js` 132, `learning-screen.js` 41 등), CSS는 8개 이상이 겹겹(journal 68KB, renewal 44KB, design 43KB …).
- 카드 그림은 개별 SVG 939개. 새 카드는 분야 4종 렌더 + 난도 틀이므로 **카드 그림 체계가 바뀐다**.
- 테스트 45개 파일, `npm test`·`npm run check`·`verify`·`test:9000`·`test:mobile`·`test:migration` 존재.

## 2. 원칙

1. **옆에 새 화면을 세우고 스위치로 전환한다.** 옛 화면을 먼저 지우지 않는다. 같은 서버·같은 기록을 쓰고 화면만 둘이다.
2. 전환 스위치: 요청 주소의 `?ui=edition` → 안정되면 기본값 → 옛 화면 제거는 별도 결정. 이용자 기록에는 스위치 값을 저장하지 않는다(되돌릴 수 있게).
3. 서버가 정답·문항 선택·카드 소유·상한을 소유한다. 시안처럼 클라이언트에 답을 두지 않는다. 대기 카드 정체는 어떤 응답에도 없다.
4. 기존 기록 보존: `explore_lives`·`explore_losses`·`retry_at`은 지우지 않는다. 새 규칙은 "새 화면에서 호출하지 않음 + 서버가 규칙 모드를 구분"으로 처리.
5. QA는 항상 임시 `ANEUN_DB`. 실제 DB는 건드리지 않는다.

## 3. 단계

### 단계 1 — 디자인 토큰·카드 부품 (화면 변화 없음, 위험 낮음)
- `design/…/tokens.css` → `public/design-tokens.css` 갱신(check가 `design/system/tokens.css`와 동일성 검사하므로 두 파일 동시 갱신).
- 카드 부품: 분야 4종 WebP(최적화) + 난도 틀 SVG 3종 + 앞면 조립(번호·말·크기 3단) 모듈 `public/edition-card.js`. 폰트는 기존 Pretendard·Cormorant 사용.
- 완료 기준: 새 `tests/edition-card.test.mjs`(말 길이별 글자 크기, 난도별 틀, 108개 전부 렌더 오류 0), 시스템 보드의 대비·겹침 검사를 같은 기준으로 `npm run check`에 이식, `npm test`·`check` 통과.

### 단계 2 — 서버: 한 판·미리보기 (옛 화면 영향 없음)
- 신규 `POST /api/explore/rounds` `{ regionId | null }` → 서버가 3문제를 구성해 저장(`explore_rounds`: player_id, day, id, list_json, position, created_at). 구성 규칙: 브론즈→실버→골드, 이미 가진 카드·열린 문항·오늘 손실 제외, 연결 쌍 우선, 같은 입력엔 같은 결과(안정).
- 한 판 안의 각 문제는 기존 `explore_encounters`로 열고(모드 `round`), 답·힌트·해설·종료는 기존 `/encounters/:id/*`를 그대로 쓴다.
- 응답에 다음 이야기 첫 줄(문장 하나, 정답·해설·문항 id 없음)을 `nextPeek`로 추가.
- 상한: 한국 날짜 기준 하루 한 판 수 제한. 초과 시 `LIMIT` 오류(한국어 메시지).
- 새 규칙 모드: 한 판 문제에는 `chargeLoss`·`requireLife`·`retry_at`을 적용하지 않는다(결정 1 이후). 기존 `openNode`·`openDaily` 동작은 그대로.
- 테스트: 상한, 같은 입력 같은 문항, 대기 카드 정체 비노출(state·recovery·seen·export), 한 판 도중 이탈·재개, 첫 답 보존, 카드 고유·보상 멱등, 옛 세션 호환(`test:migration`).

### 단계 3 — 서버: 주간판·기억나요
- 주간판: `explore_cards.acquired_at` + 만남 기록으로 집계하는 읽기 전용 `GET /api/explore/weeks/:weekId`(새 테이블 없음). 발행은 일요일(한국 시간), 이전 주는 항상 열람.
- 기억나요: 7일 전 획득 카드 중 1장. 복습 표시는 `explore_recall(player_id, card_id, seen_at)` 신규 테이블, 학습 기록·보상과 무관.
- 늦게 맞힌 카드 지급(결정 3 이후): 같은 문항 재등장 규칙과 보상 멱등 키를 함께 설계.
- 테스트: 시간대 경계(일요일 0시 KST), 빈 주, 내보내기 포함 여부, 개인정보 없는 공유 문구(개수만).

### 단계 4 — 새 화면 (스위치 뒤)
순서: ① 오늘(머리글·이번 주 줄·패널·가로 목록) ② 문제 ③ 결과·카드 뒤집기 ④ 한 판 흐름·끝 ⑤ 모음·카드 상세 ⑥ 나(읽기 크기) ⑦ 주간판 ⑧ 시작(첫 방문).
- 파일: 화면별 모듈로 분리(`public/edition/…`), `app.js`에서는 스위치 분기만 추가. 기존 모듈 재사용: `reading-preferences.js`(읽기 크기), `record-recovery.js`, `personal-library.js`.
- 모든 화면은 상태 표(설계 문서 3장)를 체크리스트로 구현: 로딩·제출 중·실패·오프라인·소진·상한.
- 완료 기준: 화면마다 320/390/데스크톱 캡처, 키보드 이동·포커스 링, 움직임 줄이기, 대비 측정, `test:mobile` 갱신.

### 단계 5 — 이전·정리
- 이용자 이전 시나리오: 목숨 소진 상태·10분 대기 중·열린 만남·미확인 결과가 있는 기록으로 새 화면 진입 → 끊김 없이 이어지는지(`test:migration` 확장).
- 옛 화면 제거·아바타 화면 정리·미사용 SVG 939개 정리는 **별도 결정과 별도 변경**. 이번 계획에는 삭제를 넣지 않는다.
- 문서 갱신: AGENTS.md, DESIGN_SYSTEM.md, PROTOTYPE_V07.md(규칙 변경 확정 후), HANDOFF.md.

## 4. 단계별 규모와 순서

| 단계 | 규모(대략) | 선행 | 병행 가능 |
| --- | --- | --- | --- |
| 1 토큰·카드 부품 | 작음 | 없음(결정 불필요) | 2와 병행 가능 |
| 2 서버 한 판 | 중간 | 결정 1·2 | 1과 병행 |
| 3 주간판·기억나요 | 중간 | 2, 결정 3 | — |
| 4 새 화면 | 큼 | 1, 2(3은 화면 ⑦에서) | 화면별 분할 가능 |
| 5 이전·정리 | 중간 | 4 | — |

가장 먼저 해도 안전한 것은 **단계 1**(규칙·기록에 영향 없음)이다.

## 5. 위험과 대응

| 위험 | 대응 |
| --- | --- |
| 새 화면이 옛 기록을 잘못 해석 | 단계 5의 이전 시나리오 테스트, 임시 DB로만 검증 |
| 규칙 모드 혼선(목숨 있는 옛 화면 vs 없는 새 화면) | 한 판 문제만 새 모드, 옛 경로 불변, 서버 테스트로 고정 |
| 108문항 소진이 빠름(하루 7장이면 약 15일) | 상한을 설정 값으로 두고 지표로 조정, 신규 콘텐츠 계획을 별도 수립 |
| 카드 그림 체계 변경으로 기존 카드 의미 손실 | 안정 카드 ID·번호는 유지, 앞면은 말·번호로 조립 |
| 클라이언트 번들 증가(CSS 중복) | 새 화면은 토큰 기반 한 파일 CSS, 옛 CSS는 스위치 뒤에서만 로드 |
| 하드코딩된 시안 답이 앱에 섞임 | 시안(`design/`)은 앱에서 import 금지, 정적 검사 추가 |

## 6. 검증 계획

각 단계 끝: `npm test`, `npm run check`, 임시 `ANEUN_DB`로 `test:migration`, 콘텐츠를 건드리면 `content:build`·`verify`·`test:9000`. 4단계는 `test:mobile`과 브라우저 흐름(첫 방문 → 오늘 → 한 판 → 모음 → 주간판). 보안은 `security:scan`·`security:probe`, 완료 선언은 하지 않는다(기존 SECURITY_REVIEW 한계 유지).

## 7. 이번 계획에서 하지 않은 것

코드·DB 변경, 커밋, 배포, 호스팅 작업(소유자 확인 규칙 유지), 실제 이용자 검증, 주제별 3D 그림 제작. 실제 폰 확인과 이용자 5~8명 시험은 4단계 완료 후 [방향 리서치](DIRECTION_RESEARCH_20261208.md)의 검증 계획대로 진행한다.

## 구현 결과 (2026-12-09)

**새 파일**: `public/edition.html`, `public/edition/{app,screens,edition-card}.js`, `edition.css`, `card.css`, `tokens.css`, `public/assets/edition/*.webp`, `public/edition-switch.js`, `server/edition.mjs`, `tests/edition{,-card,-screens,-http}.test.mjs`.
**수정**: `server/exploration.mjs`(edition 모드는 목숨 차감·10분 대기 없음), `server/api-routes.mjs`(새 경로 8개), `server.mjs`·`deployment/sites/worker.mjs`(`/api/edition/home`이 게스트를 만듦), `public/index.html`(`/?ui=edition` 스위치), `AGENTS.md`, `docs/DECISIONS.md`.

**진입**: `/edition.html` 또는 `/?ui=edition`. 옛 화면은 `/`.

**서버 경로**: `GET /api/edition/home|shelf`, `POST /api/edition/daily|rounds|recall`, `GET /api/edition/rounds/:id`, `POST /api/edition/rounds/:id/next`, `GET /api/edition/weeks/:월요일`. 문제 풀이·힌트·해설·종료는 기존 `/api/explore/encounters/:id/*`를 그대로 사용.

**확인한 것**: `npm test` 225개 통과(기존 208 + 신규 17), `npm run check`, `npm run verify` PASS(108문항 QA 포함), `security:scan` 발견 0, `test:migration`(실제 기록의 격리 복사본, 23개 표 보존) PASS, 임시 DB로 실제 서버에서 브라우저 흐름(시작→오늘→힌트→결과→한 판 3문제→한 판 끝→모음 필터→카드 상세 메모 저장→나 읽기 크기→주간판 미리보기/지난 호→하루 7문제 상한) 확인, 가장 긴 카드 말(9자 등) 겹침 없음.

**확인하지 못한 것 / 남은 것**
- `npm run test:hosted`와 호스팅 빌드: `HOSTING_OWNER_UNVERIFIED`로 거부됨(예상된 보류, 우회하지 않음).
- `npm run test:mobile`은 옛 화면용이라 새 화면은 포함하지 않음. 새 화면의 실제 폰·스크린 리더·이용자 시험은 아직.
- 새 화면 문제 풀이 중 일일 문제가 옛 방식(`daily`)으로 이미 열린 경우 그 만남은 옛 규칙(목숨 차감)을 유지한다.
- 옛 화면 제거, 아바타 화면 정리, 카드 SVG 939개 정리, 주제별 3D 그림은 하지 않음(별도 결정).
- 연결 쌍(23쌍) 우선 구성과 "기록 키" 화면은 새 화면에 아직 없음(기록 키는 옛 화면 링크).
- 커밋하지 않음.
