# 지식 여정 — v0.12 통합 계약

## 목적과 범위

오늘의 랜덤 질문과 세 섬 탐험을 유지하면서, 모은 카드가 생활 속 작은 주제로 이어지는 수집 목표를 제공한다. 장보기·경제 뉴스·뉴스 읽기·온라인 안전·밤하늘·비행의 여섯 여정에 기존 활성 카드 여섯 장씩, 총36개의 고유 카드를 묶는다. 원문·문항·ID·난도·라이프·포인트·외형·사용자DB를 수정하지 않는다.

여정 완료는 해당 카드의 수집 완료이며 지식 숙련도나 새 배지/보상을 뜻하지 않는다. 목표의 흥미와 재방문 효과는 가설이고 실제 이용자에게 아직 검증하지 않았다.

## 상태와 보안

`knowledgeTrails(game, playerId, known?)`은 현재 active catalog와 `explore_cards` 소유권만 읽어 배열을 파생한다. `known`은 서버에서 이미 구한 `discoverySets`를 재사용할 때만 넘긴다. 새 테이블·쓰기·추가API·요청본문은 없다.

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
