# 지식 여정 — v0.12 통합 계약

## 목적과 범위

오늘의 랜덤 질문과 세 섬 탐험을 유지하면서, 모은 카드가 생활 속 작은 주제로 이어지는 수집 목표를 제공한다. 장보기·경제 뉴스·뉴스 읽기·온라인 안전·밤하늘·비행의 여섯 여정에 기존 활성 카드 여섯 장씩, 총36개의 고유 카드를 묶는다. 원문·문항·ID·난도·라이프·포인트·외형·사용자DB를 수정하지 않는다.

여정 완료는 해당 카드의 수집 완료이며 지식 숙련도나 새 배지/보상을 뜻하지 않는다. 목표의 흥미와 재방문 효과는 가설이고 실제 이용자에게 아직 검증하지 않았다.

## 상태와 보안

`knowledgeTrails(game, playerId, known?)`은 현재 active catalog와 `explore_cards` 소유권만 읽어 배열을 파생한다. `known`은 서버에서 이미 구한 `discoverySets`를 재사용할 때만 넘긴다. 이 진도 계산 자체는 테이블이나 학습 기록을 쓰지 않는다. 아래 개인 목표 설정만 독립된 테이블과 API를 사용한다.

미수집 슬롯은 `{owned:false,difficulty}`만 반환한다. 이름·ID·순번·정의·문항·그림 경로를 반환하지 않으며 진행 중 카드도 예외가 없다. 획득한 슬롯만 소유자에게 `id/title/regionId/difficulty/number/summary`를 공개한다. 개인 메모·쿠키·복구키는 포함하지 않는다. 예전 콘텐츠판에 구성 카드가 없으면 그 여정을 생략한다.

`next`는 미수집 카드의 지역과 가장 낮은 난도를 추천한다. 특정 문제를 직접 열거나 해당 카드의 출제를 보장하지 않는다. 이미 본 카드가 남아 있을 수 있으므로 지도에서 기존 회복 목록도 그대로 이용한다. 여정 열람·완료 자체가 라이프/보상/일일 배정을 바꾸지 않는다.

## root 통합 지점

1. `server/exploration.mjs`에 `import { knowledgeTrails } from './knowledge-trails.mjs'`를 추가한다. `explorationState(id)` 반환에 `trails: knowledgeTrails(this, id, known)`을 추가한다. `known`은 기존 `discoverySets(id)`다.
2. `public/app.js`에서 `renderTrailLibrary`, `renderTrailHome`, `renderTrailDetail`을 가져온다. 세 함수의 ctx 계약은 `{state,esc,icon}`이며 `state.trails`는 배열이다. 홈에 `renderTrailHome(ctx)`, 도감/내 공간의 적합한 한 곳에 `renderTrailLibrary(ctx)`를 배치한다.
3. `trail-open` 액션의 `data-trail`로 전체 화면/기존 시트 안에 `renderTrailDetail(ctx,id)`를 연다. 복귀 지점/기존 history를 보존하고 연결된 기록이 바뀌면 열린 여정도 닫거나 새 상태로 렌더한다.
4. `trail-map`의 `data-region`, `data-difficulty`는 해당 섬 지도와 난도 물음표를 강조하는 데 쓴다. 클릭만으로 새 문제/일일 난도 설정을 바꾸지 않는다. 일반 탐험/회복의 기존 서버 경계를 그대로 거친다.
5. 획득 카드의 `explore-card`는 기존 소유자 카드 리더를 연다. CSS는 `public/knowledge-trails.css`의 독립 `.trail-*` 범위다. entry `journal.css`에 import하거나 최종 합칠 수 있다.

## 검증

`tests/knowledge-trails.test.mjs`: 미수집/진행 정답 가림, 다른 소유자 격리, 완료/추천 상태, DB 전체 값·라이프·보상·일일 배정 불변, 구판 호환, 렌더 빈 상태/완료/XSS를 검사한다. 실제 사용자 DB를 열지 않고 메모리 SQLite만 사용한다. 화면 통합 후320/390px·큰 글씨·뒤로 가기·기록 전환·키보드 초점은 root의 브라우저 검증 대상이다.

## 나의 여정 선택

상세 화면에서 한 여정을 개인 목표로 정하면 홈에서 그 여정을 먼저 보여준다. 다른 여정의 탐험이나 오늘의 랜덤 카드는 바뀌지 않는다. 완료한 여정도 사용자가 해제하기 전까지 선택을 유지한다. 목표 선택은 숙련도 인증이나 보상 조건이 아니다.

`installTrailPreferences(game)`는 `knowledge_trail_preferences(player_id PRIMARY KEY REFERENCES players(id), trail_id, updated_at)` 한 테이블만 추가한다. 기존 테이블 ALTER·스키마 버전 변경은 없다. 루트의 `ExplorationGame` 생성자에서 상태를 읽기 전에 설치해야 한다. getter가 누락된 설치를 자동 수행하지는 않는다.

`trailPreference(game,id)`는 본인 설정의 `string|null`을 반환한다. 기본은 null이다. 현재 콘텐츠판에서 준비되지 않은 여정은 null로 표시하되 저장한 설정을 삭제하지 않는다. `selectTrailPreference(game,id,{trailId})`는 현재 준비된 여정 ID 또는 null만 받으며 선택된 `string|null`을 반환한다. 추가 필드·위조 playerId/ownerId·잘못된 형식은 `INVALID_TRAIL`/400으로 거부한다. 없는 플레이어는404다. 같은 값의 재전송은 `updated_at`을 바꾸지 않으며 기본 null의 재전송은 행도 만들지 않는다.

루트 통합: 생성자에서 설치 → 상태에 `trailPreference: trailPreference(this,id)` → 인증된 `POST /api/explore/trails/preference`에 selector 연결. 사용자 내보내기에도 본인의 선택을 포함한다. 상세 버튼은 `data-action="trail-select" data-trail="여정ID"`이며, 이미 선택된 경우 `aria-pressed="true" data-trail=""`로 해제를 나타낸다. 앱 핸들러는 빈 문자열을 null로 바꿔 요청한다. 선택 완료 후 상태를 다시 읽고 같은 상세/스크롤을 유지하면 된다. 알림은 저장/해제의 실제 서버 결과에 맞춘다.

`tests/knowledge-trail-preferences.test.mjs`는 추가 이행·외래키·기본값·다른 소유자 격리·엄격한 본문·재전송·선택 변경/해제·구판 전환·힌트 도중 첫 답/진행/라이프/일일 배정/원장 불변·홈 우선과 토글 표시를 메모리 SQLite에서 검사한다. HTTP 익명·다른 Origin·실제 모바일 상호작용은 루트 통합 검증 대상이다.
