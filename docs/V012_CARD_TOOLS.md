# v0.12 — 모은 지식을 함께 읽고 간직하기

2026-11-30. 기존 학습·라이프·보상·DB·안정 카드 ID를 바꾸지 않는 브라우저 도구다. 새 서버 API나 외부 서비스, 라이브러리, 유료 자원을 사용하지 않는다.

## 나란히 읽기

소유 카드 리더에서 다른 소유 카드를 고르고 두 개념의 뜻·활용 예·주의점·출처를 비교한다. 검색은 모은 카드의 이름/한 줄 뜻에 한정한다. 현재 카드와 이전 탐험 보관 카드를 중복 없이 다루며 처음에는 최근 48장을 보여준다. 메모를 검색하거나 비교 결과에 넣지 않는다.

두 열은 동일한 라벨 아래 정렬하고 320px에서도 넘치지 않게 줄바꿈한다. 뜻을 임의로 재작성하거나 두 개념이 비슷하다는 사실 주장을 만들지 않는다. 카드에 없는 활용 예는 없다고 표시한다. 자기 카드/원래 카드로 돌아가기는 기존 상세 API로 소유권을 다시 확인한다.

## 지식 엽서

서버가 소유권을 확인한 카드 상세로 1080×1440 PNG를 브라우저 안에서 만든다. 이미지에는 고유 일러스트·카드명·한 줄 뜻·분야·난도·출처 호스트·VEREUM만 그린다. 메모·개인 식별자·수집 시각·활동·포인트·복구키는 복사하지 않는다. 원본은 변경하지 않는다.

그림/자체 제공 폰트 준비 → 이미지 생성 → 실제 PNG 미리보기 → 별도 사용자 클릭으로 이미지 저장/기기 공유 순서다. 기기 공유의 지원 여부는 완성된 PNG File로 검사한다. `sharePostcard()`는 비동기 준비를 먼저 하지 않고 네이티브 공유를 즉시 호출하므로 준비 완료 화면의 클릭 핸들러에서 호출한다. 미지원은 이미지 저장을 제공하며 취소를 공유 성공으로 표시하지 않는다.

한글/이모지를 분리하지 않는 측정 줄바꿈, 긴 이름의 축소/말줄임, 한 줄 뜻의 높이 제한을 적용한다. 이미지/폰트/Blob 실패는 명시적 오류이며 각 준비 단계의 대기는 10초로 제한한다. 화면 닫기/기록 연결 변경은 AbortController로 작업을 취소하고, 완료된 임시 캔버스 메모리는 해제한다. 공개 원화의 같은 서버 경로만 로드한다. API·메모·인증 정보는 캔버스에 요청하지 않는다.

## 통합 계약

`public/card-tools.js`:

- `renderComparePicker(ctx, sourceCard, query = '')`: `data-compare-search` 폼, `query` 필드. `compare-with` 버튼의 `data-card`는 원래 카드, `data-other`는 비교 카드.
- `renderCardComparison(ctx, left, right)`: `card-compare`로 상대 재선택, `explore-card`로 원래 카드 복귀. 주요 문장에 `.comparison-copy`/`.comparison-definition`을 제공한다.
- `renderPostcard(ctx, card, {status, error, ready, busy, canShare, previewUrl})`: 처음 `postcard-generate`, 준비 뒤 `postcard-download`/지원 시 `postcard-share`. `previewUrl`은 생성한 Blob URL만 허용한다.
- `createPostcard(card, {regionLabel, signal})`: `{blob, fileName, width, height}`. Blob URL은 만들지 않는다. 앱이 미리보기 URL을 만들고 화면 닫기/다른 기록 연결 때 해제한다.
- `postcardShareSupported(result)`: 완성 PNG의 파일 공유 지원 여부.
- `sharePostcard(result)`: 미지원 `false`, 공유 진입 `true`, 취소/거부는 원래 예외. 플랫폼마다 Promise 완료 의미가 다르므로 ‘상대에게 전달 완료’로 해석하지 않는다.
- `downloadPostcard(result)`: 로컬 다운로드를 요청하고 3초 후 Object URL을 해제한다. 다운로드 UI의 OS 저장 완료를 판정하지 않는다.

모든 렌더러와 생성기는 `owned === true`와 안전한 문자열 ID를 요구한다. 이는 클라이언트 표시의 방어선이며 서버 인증을 대신하지 않는다. 앱은 항상 소유권 검증 상세 API를 거쳐 데이터를 전달해야 한다. 미수집/진행 문제를 도구에 전달하지 않는다.

`public/card-tools.css`는 `ct-` namespace다. 앱의 단일 `journal.css`에서 `@import`로 사용한다. 기존 토큰을 재사용하며 기존 스타일 파일은 수정하지 않는다.

## 검증과 한계

`tests/card-tools.test.mjs`: 11개 테스트. 미수집 차단, 개인 필드의 HTML/캔버스 제외, 검색 경계/중복, 악성 텍스트/URL, UI 상태, 한글/이모지 줄바꿈, 이미지/크기/Blob 실패, 취소, 네이티브 공유의 동기 호출/취소, 다운로드 오류의 URL 해제를 검사한다. 실제 브라우저 통합 검수는 root의 모바일 QA에서 수행한다. 실물 iOS/Android의 공유 대상·OS 다운로드 완료는 아직 검증하지 않았다.

API 동작은 2026-11-30 [MDN Web Share](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share)와 [Canvas toBlob](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob)을 확인했다. Web Share는 일부 브라우저/보안 컨텍스트에서만 가능하고 PNG 변환은 null/보안 예외를 반환할 수 있어 각 경로를 분리했다.
