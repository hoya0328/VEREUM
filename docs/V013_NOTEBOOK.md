# v0.13 — 나의 지식 노트

2026-12-01. 내가 소유한 카드에 저장한 개인 메모를 한곳에서 찾아 읽고, 명시적으로 TXT 파일을 기기에 저장한다. 새 DB·외부 서비스·과금·학습/보상 변경은 없다.

## 데이터 계약

`knowledgeNotebook(game, playerId)`는 존재하는 플레이어를 확인하고 `personal_cards`와 `explore_cards`를 플레이어/카드 두 키로 내부 결합한다. 저장한 메모가 있는 현재/보관 카드만 최신 메모 저장순으로 반환한다. 비소유/진행 문제의 잘못 남은 journal 행, 빈 메모, 카탈로그에서 사라진 항목은 제외한다. 원래 27개 카드도 같은 안정 ID로 읽는다.

반환값은 `{entries:[{id,title,regionId,difficulty,summary,note,updatedAt,archived}]}`다. 플레이어 ID·복구키·정답·보기·학습 기록·원장은 조회하지 않는다. 읽기로 DB를 수정하지 않는다. HTTP 인증과 `Cache-Control: no-store`는 root의 `GET /api/explore/notebook` 통합에서 유지한다. 클라이언트가 보낸 소유자 필드를 신뢰하지 않는다.

## 화면과 검색

`renderNotebook(ctx,data,query='')`는 `ctx.esc`로 카드 내용·메모·검색어를 이스케이프한다. `data-notebook-search` 폼의 입력명은 `query`다. 제목·뜻·개인 메모·분야로 검색하며 검색어를 URL/history/storage에 넣지 않는다. 루트 컨트롤러는 개인 데이터/검색어를 메모리에 두고 기록 연결 변경·화면 닫기 때 제거한다.

`explore-card`/`data-card`는 기존 카드 리더를 열고 소유권을 재확인한다. 노트가 없으면 도감으로 안내한다. 검색 결과가 없으면 검색어 변경을 안내하며 저장 버튼을 비활성화한다. 앱의 글자 크기 설정과 기존 블랙/아이보리/세이지 토큰을 재사용한다. CSS는 `knowledge-notebook.css`의 `kn-` namespace이며 journal.css에서 import한다.

## 기기에 저장

`createNotebookText(entries,{query=''})`는 현재 검색 결과만 포함한 문자열을 만든다. 전체/검색 결과 수와 개인 메모가 들어간다는 안내를 화면/파일에 표시한다. ID·임의 객체·계정/정답/복구 필드는 내보내지 않는다. 사용자 메모 자체는 개인 평문으로 보존한다.

`downloadNotebook(entries,{query=''})`는 UTF-8 BOM을 포함한 `text/plain;charset=utf-8` Blob으로 `VEREUM-나의지식노트.txt` 저장을 요청한다. HTML·Markdown처럼 실행/렌더링하지 않는다. `target=_blank`/`rel=noopener noreferrer`를 써서 현재 문서의 미저장 메모 이탈을 유발하지 않으며 Object URL을 3초 후 해제한다. 공유/외부 전송 API는 사용하지 않는다. 결과는 `{count,fileName}`이며 OS 저장 완료를 의미하지 않는다.

root는 다운로드 직전에 owner API를 재조회하고 recordScope가 그대로인지 확인해야 한다. 화면에 보이던 노트와 다른 사용자로 연결이 바뀌었으면 파일을 만들지 않는다. 로딩/실패/재연결 UI는 root controller가 담당한다. 내보낸 개인 파일의 보관은 사용자가 선택한다.

## 검증

`tests/knowledge-notebook.test.mjs`는 소유자 양성 대조/다른 사용자 격리, 빈 메모·비소유 진행 카드 제외, 원래27개와 현재 카드의 안정 ID, DB 전체 보존(라이프·보상·세션 포함), NFC 검색, 악성 HTML·검색어 이스케이프, TXT 최소 필드와 검색 범위, UTF-8 MIME·새 대상·Object URL 해제를 확인한다. 실제 브라우저 흐름은 root 통합 QA, 실물폰 OS 저장은 별도 검증 대상이다.
