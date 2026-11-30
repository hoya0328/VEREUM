# v0.14 학습·수집 도구

2026-12-01. 창업자가 가상 QA의 개선·신기능 후보 구현을 승인했다. 이 묶음은 기존 학습/정답/라이프/보상/외형 규칙을 바꾸지 않는다. 실제 사용자 DB나 계정을 QA에 사용하지 않았으며 모든 초안·선택·이미지 URL은 메모리에만 둔다.

## 구현한 경험

- **선택형 난도 맛보기:** 출제 은행과 별개의 공개 언어 예시3개를 읽고 시작 난도를 제안받는다. 단계별 답은 메모리에만 두고 카드/라이프/포인트/학습 원장 API는 호출하지 않는다. 최종 적용은 사용자 버튼과 기존 난도 설정만 사용한다. 3개 예시는 정확한 지식 수준 측정이나 인증이 아니라고 표시한다.
- **노트에서 바로 수정:** 저장한 카드 메모의 목록에서 편집한다. 기존 소유 카드 상세와 journal API를 재사용하며 GET/POST 응답 recordScope, 쓰기 전 expectedRecordScope, revision을 확인한다. 600코드포인트 제한과 HTML 이스케이프를 유지한다. 409충돌은 초안을 남기고 최신 서버 메모를 보여주며, 사용자가 확인한 뒤 다시 저장해야 한다. 성공하면 기존 검색조건의 노트 목록으로 돌아온다.
- **초안 보호:** 기존 noteDrafts Map의 형태와 beforeunload 보호를 재사용한다. ‘초안 남기고 노트로’는 메모리 초안을 보존하고 ‘작성 중인 내용 버리고 노트로’만 삭제한다. 원래의 카드 읽기로 가도 같은 초안을 사용할 수 있다. 메모·검색어·HTML은 URL/history/localStorage에 저장하지 않는다. 새로고침/창 닫기까지 영구 보관된다고 약속하지 않는다.
- **나의 취향 세 장:** 소유 그림3장을 고르고1080×1440 PNG로 보관한다. 후보는6장씩 나눠 보여주며 다른 페이지에서 고른 카드도 위에서 해제할 수 있다. 선택은 이 화면에서만 유지된다.
- **완성한 지식 여정 엽서:** 6장을 전부 소유한 여정에서1080×1920 PNG를 만든다. 단순히 complete라는 표시만으로 허용하지 않고6개 카드의 owned도 확인한다.
- **배운 한 줄 복사:** 소유 카드의 공개 제목과 정의만 명시적 버튼으로 클립보드에 복사한다. 비지원/거부 시 readonly 텍스트를 직접 선택할 수 있다. 자동 발송/공유나 개인 메모 복사는 하지 않는다.

## 보안·수명 경계

이미지를 만들기 전에 각각의 카드 상세를 서버에서 다시 읽어 owned/id/recordScope를 확인한다. 기존 `postcardContent`를 재사용해 title/definition/domain/image 같은 공개 필드만 캔버스에 넘기며 원래 객체의 journal, playerId, recordScope, 정답은 그리지 않는다. 카드 그림은 기존 cardImage의 같은 출처 자산 경로만 사용한다.

generation·현재 modal kind·recordScope·AbortController로 늦은 응답을 구분한다. 닫기/연결 변경/선택 변경 시 이미지 URL을 revoke하고 진행 중 작업을 취소한다. 생성 완료는 다운로드와 구별하고 명시적 저장 버튼에서만 기존 PNG 다운로드를 호출한다. 네트워크/그림/캔버스 실패는 준비 완료로 처리하지 않으며 오류와 재시도 버튼을 남긴다.

## app.js 통합 계약

앱 통합은 UX 작업에서 담당한다. 스타일은 `qa-tools.css`를 현재 `journal.css`에서 import한다.

```js
const qaTools = createQaTools({
  api,
  context,
  show: showKnowledgeDetail,
  current: (kind) => dialog.open && history.state?.modal?.kind === kind,
  notify: toast,
  applyDifficulty: async (grade) => {
    /* 기존 설정/온보딩의 선택을 적용 */
  },
});
```

- `qaTools.open({kind:'difficulty-taster'})`, `{kind:'curation'}`, `{kind:'trail-postcard',trailId}`, `{kind:'definition-copy',cardId}`. 복원도 같은 open을 사용한다.
- 진입 버튼 `qa-curation-open`, `qa-trail-postcard`는 앱에서 open으로 연결한다. 그 밖의 `qa-` 액션은 `await qaTools.action(action, el.dataset)`으로 전달한다. 처리 여부 boolean을 반환한다. 상세 액션은 qa-taster-answer/next/restart/apply, qa-curation-toggle/page, qa-image-generate/download, qa-definition-copy다.
- 위4개 kind를 reader-sheet에 포함한다. closeDetail, 원치 않는 모달 전환, 기록 변경, 모달 close에서 `qaTools.dispose()`를 호출한다.
- notebook의 `current`는 notebook과 notebook-edit를 모두 허용한다. 편집/복원은 `notebook.edit(cardId, notebookQuery)`로 호출한다. 개인 검색어는 기존 notebookQuery 메모리 변수에만 둔다.
- form `[data-notebook-note]`의 submit은 `await notebook.save()`를 호출한다. save가 성공 시 검색 목록 복귀를 처리한다. input `[data-notebook-note-input]`은 `notebook.input(value)`를 호출하고 반환 count/dirty를 `[data-notebook-note-count]`, `[data-notebook-note-status]`에 표시한다.
- notebook-edit/cancel-edit/discard-edit/accept-latest 액션을 각각 notebook.edit/cancelEdit/discardEdit/acceptLatest에 연결한다. cancel은 초안을 보존하고 discard만 삭제한다. history에는 kind/cardId만 넣는다.
- 부모 작업의 서버 변경 필요: 소유 카드 상세와 journal 응답 최상위 recordScope, journal body.expectedRecordScope 불일치 시 쓰기 없는409. 이 도구 작업에서 서버는 수정하지 않는다.

## 검증

새 도구/컨트롤러/노트편집20개와 기존 관련27개, 합계47개 집중 검사가 통과했다. 서로 다른 소유 범위, 실제 기존 초안과409충돌, 쓰기 범위, 네트워크 실패, 600자/이모지, 늦은 응답, 미수집/중복/불완주, PNG 공개 projection, 취소·Object URL 정리, 클립보드 지원/거부·늦은 거부 응답, private내용의 history/렌더/캔버스 제외를 검사했다. 캔버스 단위 검사는 fakeCanvas로 호출·치수·그릴 문자열을 확인한 것이며 실제 PNG 렌더/브라우저 다운로드 증거가 아니다.

최종 통합에서는 별도 메모리DB와 모바일 브라우저로 난도 맛보기/노트 수정·Back/3장 및6장 실제 PNG 생성·저장/닫기·연결 변경을 확인해야 한다. 실물 iOS/Android의 클립보드/파일 저장/보조기기와 실제 선호·학습 효과는 별도 검증이다. 과금·새 외부 서비스·배포는 이 묶음에서 수행하지 않았다.
